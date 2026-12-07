"""Python copy of the app's PairChain (domain/.../vggtscan/PairChain.kt), same arithmetic, for checks on a computer.

Window w holds photos (w-1, w); joined coordinates = photo 0's camera (x right, y down, z forward) in window 1's unit.
Unit change between windows = median depth ratio of the shared photo over pixels confident (top half) in both.
The closing window (last, 0) spreads the leftover turn, unit and position error evenly along the chain.
pairs.bin format: see PairRun.kt.
"""
import struct

import numpy as np

MAGIC = 0x4F574C50


def camera(p9, H, W, focal=None):
    t = np.asarray(p9[:3], np.float64)
    x, y, z, w = (float(v) for v in p9[3:7])
    n = np.sqrt(x * x + y * y + z * z + w * w); x, y, z, w = x / n, y / n, z / n, w / n
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    fy = (H / 2.0) / np.tan(float(p9[7]) / 2); fx = (W / 2.0) / np.tan(float(p9[8]) / 2)
    if focal is not None:
        fx = fy = float(focal)
    return R, t, fx, fy, W / 2.0, H / 2.0


def _median_upper(v):
    s = np.sort(v)
    return s[len(s) // 2]


def axis_angle(m):
    ang = np.arccos(np.clip((np.trace(m) - 1) / 2, -1, 1))
    v = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]])
    nv = np.linalg.norm(v)
    return (v / nv if nv >= 1e-12 else np.array([0.0, 0.0, 1.0])), ang


def rodrigues(k, th):
    c, s, v = np.cos(th), np.sin(th), 1 - np.cos(th)
    x, y, z = k
    return np.array([[c + x * x * v, x * y * v - z * s, x * z * v + y * s],
                     [y * x * v + z * s, c + y * y * v, y * z * v - x * s],
                     [z * x * v - y * s, z * y * v + x * s, c + z * z * v]])


class Window:
    def __init__(self, a, b, pose, depth, conf, focal=None):
        self.a, self.b = a, b
        self.pose = np.asarray(pose, np.float32).reshape(2, 9)
        self.depth = np.asarray(depth, np.float32)
        self.conf = np.asarray(conf, np.float32)
        self.focal = None if focal is None else [float(f) for f in focal]


class PairChain:
    def __init__(self, H, W):
        self.H, self.W = H, W
        self.windows, self.rel, self.unit = [], [], []
        self.closure = None
        self.warnings = []
        self.poses = []

    @property
    def photos(self):
        return 0 if not self.windows else len(self.windows) + 1

    def _plane(self, w, slot):
        return w.depth.reshape(2, -1)[slot], w.conf.reshape(2, -1)[slot]

    def _ratio(self, w1, s1, w2, s2):
        d1, c1 = self._plane(w1, s1); d2, c2 = self._plane(w2, s2)
        m = (c1 >= _median_upper(c1)) & (c2 >= _median_upper(c2)) & (d1 > 0) & (d2 > 0) & np.isfinite(d1) & np.isfinite(d2)
        if m.sum() < 50:
            return float("nan")
        return float(_median_upper(d1[m].astype(np.float64) / d2[m].astype(np.float64)))

    def _relative(self, w):
        Ra, ta, *_ = camera(w.pose[0], self.H, self.W)
        Rb, tb, *_ = camera(w.pose[1], self.H, self.W)
        r = Ra @ Rb.T
        return r, ta - r @ tb

    def _chain(self, units, fix=None):
        out = []
        a = np.eye(3); o = np.zeros(3)
        out.append((a, o, 1.0))
        for w, (r, t) in enumerate(self.rel):
            a_fixed = fix(w) @ a if fix else a
            o = o + units[w] * (a_fixed @ t)
            a = a @ r
            out.append(((fix(w + 1) @ a) if fix else a, o, units[w]))
        return out

    def add(self, w):
        assert self.closure is None and w.a == len(self.windows) and w.b == len(self.windows) + 1
        r, t = self._relative(w)
        s = 1.0 if not self.windows else self.unit[-1] * self._ratio(self.windows[-1], 1, w, 0)
        if not np.isfinite(s) or s <= 0:
            s = self.unit[-1] if self.unit else 1.0
            self.warnings.append(f"photos {w.a + 1} and {w.b + 1}: unit change not measurable, previous unit kept")
        self.windows.append(w); self.rel.append((r, t)); self.unit.append(s)
        self.poses = self._chain(self.unit)

    def close(self, w, max_turn=20.0, max_unit=0.25):
        n = self.photos
        assert n >= 3 and w.a == n - 1 and w.b == 0
        rc, tc = self._relative(w)
        sc = self.unit[-1] * self._ratio(self.windows[-1], 1, w, 0)
        g = self._ratio(self.windows[0], 0, w, 1) / sc
        raw = self._chain(self.unit)
        turn = raw[n - 1][0] @ rc
        axis, ang = axis_angle(turn)
        turn_deg = float(np.degrees(ang))
        end = raw[n - 1][1] + sc * (raw[n - 1][0] @ tc)
        shift = float(np.linalg.norm(end))
        if turn_deg > max_turn or abs(g - 1) > max_unit or not np.isfinite(g):
            self.closure = {"turn_deg": turn_deg, "unit_ratio": g, "shift": shift, "applied": False}
            return
        fixed = [u * np.exp(np.log(g) * i / n) for i, u in enumerate(self.unit)]
        sc_fixed = sc * np.exp(np.log(g) * (n - 1) / n)
        fix = lambda k: rodrigues(axis, -ang * k / n)
        turned = self._chain(fixed, fix)
        end2 = turned[n - 1][1] + sc_fixed * (turned[n - 1][0] @ tc)
        self.poses = [(a, o - end2 * k / n, s) for k, (a, o, s) in enumerate(turned)]
        self.closure = {"turn_deg": turn_deg, "unit_ratio": g, "shift": shift, "applied": True}

    def source(self, k):
        return (self.windows[0], 0) if k == 0 else (self.windows[k - 1], 1)

    def points(self):
        """Joined points (photos, H, W, 3) float32, confidence (photos, H, W), extrinsics (photos, 3, 4) world->camera."""
        n, H, W = self.photos, self.H, self.W
        vv, uu = np.mgrid[0:H, 0:W]
        pts = np.zeros((n, H, W, 3), np.float32); conf = np.zeros((n, H, W), np.float32); extr = np.zeros((n, 3, 4))
        for k in range(n):
            a, o, s = self.poses[k]
            w, slot = self.source(k)
            _, _, fx, fy, cx, cy = camera(w.pose[slot], H, W, None if w.focal is None else w.focal[slot])
            d = w.depth.reshape(2, H, W)[slot].astype(np.float64) * s
            X = np.stack([(uu - cx) / fx * d, (vv - cy) / fy * d, d], -1)
            pts[k] = (X @ a.T + o).astype(np.float32)
            conf[k] = w.conf.reshape(2, H, W)[slot]
            extr[k, :, :3] = a.T; extr[k, :, 3] = -a.T @ o
        return pts, conf, extr


def write_pairs(path, H, W, windows, closing):
    with open(path, "wb") as f:
        f.write(struct.pack(">iiiiii", MAGIC, 1, len(windows), H, W, 1 if closing else 0))
        for w in windows:
            f.write(struct.pack(">ii", w.a, w.b))
            focal = np.zeros(0, np.float32) if w.focal is None else np.asarray(w.focal, np.float32)
            for arr in (w.pose.reshape(-1), w.depth.reshape(-1), w.conf.reshape(-1), focal):
                a = np.ascontiguousarray(arr, dtype=">f4")
                f.write(struct.pack(">i", a.size)); f.write(a.tobytes())


def read_pairs(path):
    with open(path, "rb") as f:
        magic, ver, n, H, W, closing = struct.unpack(">iiiiii", f.read(24))
        assert magic == MAGIC and ver == 1
        out = []
        for _ in range(n):
            a, b = struct.unpack(">ii", f.read(8))
            arrs = []
            for _ in range(4):
                (c,) = struct.unpack(">i", f.read(4))
                arrs.append(np.frombuffer(f.read(4 * c), dtype=">f4").astype(np.float32))
            pose, depth, conf, focal = arrs
            out.append(Window(a, b, pose, depth, conf, focal if focal.size == 2 else None))
    return H, W, out, bool(closing)
