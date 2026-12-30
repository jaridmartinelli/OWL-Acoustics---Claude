/* Draws the shapes of mesh.js with the phone's graphics chip (WebGL 2), so what is in front really covers what is behind: solid walls, sloped ceilings,
   pieces on walls and the view from inside the room all come out right. No library. If a phone has no WebGL 2, make() gives null and the page keeps its
   own canvas drawing. Colours come in as [r, g, b] 0 to 1; style(face, group) and lines(edge, group) belong to the look, not to this file. */
const Draw3 = (() => {
  const VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec4 aC; in float aM; uniform mat4 uM; uniform vec3 uMove; out vec3 vP; out vec3 vN; out vec4 vC; flat out float vM;
void main(){ vP=aP+uMove; vN=aN; vC=aC; vM=aM; gl_Position=uM*vec4(vP,1.); }`;
  const FS = `#version 300 es
precision highp float; in vec3 vP; in vec3 vN; in vec4 vC; flat in float vM; uniform float uAlpha,uAO,uLit; uniform vec4 uWall[24]; uniform int uNW; uniform vec4 uGrid; uniform vec3 uBig; uniform vec4 uTint; uniform vec3 uSun; out vec4 o;
float seg(vec2 p, vec4 s){ vec2 a=p-s.xy,b=s.zw-s.xy; float t=clamp(dot(a,b)/max(dot(b,b),1e-4),0.,1.); return length(a-b*t); }
float ln(float v,float step,float w){ float f=abs(fract(v/step-.5)-.5)*step, d=fwidth(v); return 1.-smoothstep(d*w*.5,d*(w*.5+1.),f); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 c=vC.rgb; int m=int(vM+.5);
 if(m==5||m==6){ float row=floor(vP.y/5.2), off=hash(vec2(row,3.))*60., col=floor((vP.x+off)/62.); float t=hash(vec2(row,col)); c*=.9+.17*t; float g=sin(vP.x*.35+hash(vec2(row,col+9.))*40.+sin(vP.y*2.1)*1.2)*.5+.5; c*=.975+.035*g; float d=fwidth(vP.y); float e=min(fract(vP.y/5.2),1.-fract(vP.y/5.2))*5.2; c*=1.-.22*(1.-smoothstep(d*.4,d*1.4+.06,e))*clamp(1.4-d*1.2,0.,1.); }
 if(uLit>0.){ float d=dot(normalize(vN),uSun); float l=mix(1.,.80+.24*(.5+.5*d)*(1.+.35*d),uLit); c*=l; }
 if(uAO>0.){ float k=0.; if(m==2||m==3||m==6||m==1||m==4){ float near=1e4,two=1e4; for(int i=0;i<24;i++){ if(i>=uNW) break; float d=seg(vP.xy,uWall[i]); if(m==1&&d<.4) continue; if(d<near){two=near;near=d;} else two=min(two,d); } k+=.55*exp(-near/9.)+.28*exp(-near/34.)+.2*exp(-two/22.); } if(m==1||m==4){ k+=.45*exp(-max(vP.z,0.)/8.)+.2*exp(-max(vP.z,0.)/30.); } c*=1.-uAO*k; }
 if((m==2||m==6)&&uGrid.a>0.){ float a=max(ln(vP.x,12.,1.),ln(vP.y,12.,1.)); float b=max(ln(vP.x,60.,1.6),ln(vP.y,60.,1.6)); float far=clamp(1.6-fwidth(vP.x)*.35-fwidth(vP.y)*.35,0.,1.); c=mix(c,uGrid.rgb,a*uGrid.a*far); c=mix(c,uBig,b*min(1.,uGrid.a*1.7)); }
 c=mix(c,uTint.rgb,uTint.a); float al=vC.a*uAlpha; if(al<.004) discard; o=vec4(c*al,al); }`;
  const LV = `#version 300 es
in vec3 aA; in vec3 aB; in vec2 aS; in vec4 aC; in float aW; uniform mat4 uM; uniform vec3 uMove; uniform vec2 uRes; uniform float uBias; out vec4 vC; out float vE; out float vH;
void main(){ vec4 a=uM*vec4(aA+uMove,1.), b=uM*vec4(aB+uMove,1.); const float N=1.; vC=aC; vE=aS.x; vH=aW; if(a.w<N&&b.w<N){ gl_Position=vec4(2.,2.,2.,1.); return; } if(a.w<N) a=mix(a,b,(N-a.w)/(b.w-a.w)); else if(b.w<N) b=mix(b,a,(N-b.w)/(a.w-b.w));
 vec2 p=a.xy/a.w*uRes*.5, q=b.xy/b.w*uRes*.5, d=q-p; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x); vec4 e=aS.y>.5?b:a; vec2 s=(aS.y>.5?1.:-1.)*d*aW*.35+n*aS.x*(aW*.5+.6); e.xy+=s/uRes*2.*e.w; e.z-=uBias*e.w; gl_Position=e; }`;
  const LF = `#version 300 es
precision mediump float; in vec4 vC; in float vE; in float vH; uniform float uAlpha; out vec4 o; void main(){ float w=vH*.5+.6, a=vC.a*uAlpha*clamp((1.-abs(vE))*w+.1,0.,1.); if(a<.004) discard; o=vec4(vC.rgb*a,a); }`;
  const MAT = { floor: 2, ceil: 3, step: 3, wall: 1, cap: 0, wood: 5, floorWood: 6 };

  function make(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
    const prog = (v, f, at) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    let S, L, fb, lb, fa, la, parts = [], lost = false;
    function start() {
      S = prog(VS, FS, ['aP', 'aN', 'aC', 'aM']); L = prog(LV, LF, ['aA', 'aB', 'aS', 'aC', 'aW']); fb = gl.createBuffer(); lb = gl.createBuffer(); fa = gl.createVertexArray(); la = gl.createVertexArray();
      const lay = (vao, buf, sizes) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); const st = sizes.reduce((a, b) => a + b) * 4; let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); gl.bindVertexArray(null); }; lay(fa, fb, [3, 3, 4, 1]); lay(la, lb, [3, 3, 2, 4, 1]);
    }
    start(); let keep = null; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; start(); if (keep) set(...keep); api.onrestore && api.onrestore(); });
    // the shapes, once each time the room changes: turning and zooming send nothing new to the chip
    function set(M, style, lines) {
      keep = [M, style, lines]; const f = [], l = []; parts = [];
      for (const g of M.groups) {
        const f0 = f.length / 11, l0 = l.length / 13; let cx = 0, cy = 0, cz = 0, n = 0, clear = false;
        for (const a of g.faces) { const s = style(a, g); if (!s) continue; const m = s.m !== undefined ? s.m : MAT[a.k] || 0, c = s.c, al = s.a === undefined ? 1 : s.a; if (al < 1) clear = true; for (const t of a.t) for (const i of t) { const p = a.p[i]; f.push(p[0], p[1], p[2], a.n[0], a.n[1], a.n[2], c[0], c[1], c[2], al, m); cx += p[0]; cy += p[1]; cz += p[2]; n++; } }
        for (const e of g.edges) { const s = lines && lines(e, g); if (!s) continue; const q = [...e.a, ...e.b], c = [s.c[0], s.c[1], s.c[2], s.a === undefined ? 1 : s.a, s.w || 1]; for (const [sd, en] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) l.push(...q, sd, en, ...c); }
        parts.push({ g, f0, fn: f.length / 11 - f0, l0, ln: l.length / 13 - l0, at: n ? [cx / n, cy / n, cz / n] : [0, 0, 0], clear });
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.DYNAMIC_DRAW);
      api.count = f.length / 33; api.M = M;
    }
    function draw(cam, o) {
      if (lost) return; const w = canvas.width, h = canvas.height; gl.viewport(0, 0, w, h); const bg = o.back || [0, 0, 0, 0]; gl.clearColor(bg[0] * bg[3], bg[1] * bg[3], bg[2] * bg[3], bg[3]); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!keep) return;
      const M = keep[0], m = cam.matrix(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      const list = parts.map(p => { const s = o.group(p.g) || {}; return { p, a: s.a === undefined ? 1 : s.a, la: s.la === undefined ? (s.a === undefined ? 1 : s.a) : s.la, tint: s.tint, move: s.move || [0, 0, 0], late: s.late, d: Math.hypot(p.at[0] - cam.eye[0], p.at[1] - cam.eye[1], p.at[2] - cam.eye[2]) }; });
      const solid = list.filter(e => e.a > .995 && !e.p.clear), clear = list.filter(e => (e.a > .004 || e.la > .004) && !solid.includes(e)).sort((a, b) => (a.late || 0) - (b.late || 0) || b.d - a.d);
      const faces = E => { gl.useProgram(S.p); gl.uniformMatrix4fv(S.u.uM, false, m); gl.uniform1f(S.u.uAO, o.ao || 0); gl.uniform1f(S.u.uLit, o.lit === undefined ? 1 : o.lit); gl.uniform3fv(S.u.uSun, o.sun || [-.42, -.55, .72]); const g = o.grid; gl.uniform4f(S.u.uGrid, ...(g ? [...g.c, g.a] : [0, 0, 0, 0])); gl.uniform3f(S.u.uBig, ...(g ? g.big || g.c : [0, 0, 0])); const q = M.W.slice(0, 24).flatMap(w => [w.a.x, w.a.y, w.b.x, w.b.y]); if (S.u.uWall) gl.uniform4fv(S.u.uWall, new Float32Array(q)); gl.uniform1i(S.u.uNW, Math.min(24, M.W.length)); gl.bindVertexArray(fa); for (const e of E) { if (!e.p.fn || e.a < .004) continue; gl.uniform1f(S.u.uAlpha, e.a); gl.uniform3fv(S.u.uMove, e.move); gl.uniform4f(S.u.uTint, ...(e.tint || [0, 0, 0, 0])); gl.drawArrays(gl.TRIANGLES, e.p.f0, e.p.fn); } };
      const lines = (E, bias) => { gl.useProgram(L.p); gl.uniformMatrix4fv(L.u.uM, false, m); gl.uniform2f(L.u.uRes, w / (o.dpr || 1), h / (o.dpr || 1)); gl.uniform1f(L.u.uBias, bias); gl.bindVertexArray(la); for (const e of E) { if (!e.p.ln || e.la < .004) continue; gl.uniform1f(L.u.uAlpha, e.la); gl.uniform3fv(L.u.uMove, e.move); gl.drawArrays(gl.TRIANGLES, e.p.l0, e.p.ln); } };
      faces(solid); gl.depthMask(false); lines(solid, 1.2e-4); for (const e of clear) { gl.depthMask(e.a > .6); faces([e]); gl.depthMask(false); lines([e], 1.2e-4); } gl.depthMask(true); gl.bindVertexArray(null);
    }
    const api = { gl, set, draw, count: 0, M: null, drop() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } }; return api;
  }
  return { make };
})();

/* The eye: where it stands, which way it looks (head: a direction on the plan, pitch: up is more than 0) and how wide it sees. One eye for the view from
   above, facing a wall and walking inside, so going from one to the other is one movement. Screen numbers are css pixels. */
const Eye3 = (() => {
  function eye(w, h) {
    const c = { eye: [0, 0, 100], head: [0, -1], pitch: 0, fov: 38 * Math.PI / 180, w, h, near: 2, far: 9000, R: null, U: null, F: null };
    c.set = o => { Object.assign(c, o); const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), [x, y] = c.head; c.F = [x * cp, y * cp, sp]; c.R = [-y, x, 0]; c.U = [-x * sp, -y * sp, cp]; return c; };
    c.f = () => 1 / Math.tan(c.fov / 2); c.view = p => { const d = [p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]], q = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; return [q(c.R), q(c.U), q(c.F)]; };
    c.at = p => { const v = c.view(p), k = c.f() * c.h / 2 / Math.max(v[2], 1e-3); return { x: c.w / 2 + v[0] * k, y: c.h / 2 - v[1] * k, d: v[2], k }; };   /* k: css pixels an inch takes at that depth */
    c.ray = (x, y) => { const t = 1 / c.f(), a = (x - c.w / 2) / (c.h / 2) * t, b = -(y - c.h / 2) / (c.h / 2) * t; const d = [0, 1, 2].map(i => c.F[i] + c.R[i] * a + c.U[i] * b), l = Math.hypot(...d); return { o: c.eye.slice(), d: d.map(v => v / l) }; };
    c.matrix = () => { const f = c.f(), as = c.w / c.h, n = c.near, r = c.far, e = c.eye, t = v => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]), R = c.R, U = c.U, F = c.F, A = (r + n) / (r - n), B = -2 * r * n / (r - n); const m = new Float32Array(16); for (let i = 0; i < 3; i++) { m[i * 4] = R[i] * f / as; m[i * 4 + 1] = U[i] * f; m[i * 4 + 2] = F[i] * A; m[i * 4 + 3] = F[i]; } m[12] = t(R) * f / as; m[13] = t(U) * f; m[14] = t(F) * A + B; m[15] = t(F); return m; };
    return c.set({});
  }
  // round a point: phi turns, tilt 0 is straight down and 90 degrees is level
  const orbit = (c, o) => { const s = Math.sin(o.tilt), k = Math.cos(o.tilt), x = Math.sin(o.phi), y = Math.cos(o.phi); return c.set({ eye: [o.at[0] + o.dist * x * s, o.at[1] + o.dist * y * s, o.at[2] + o.dist * k], head: [-x, -y], pitch: o.tilt - Math.PI / 2, ...(o.fov && { fov: o.fov }) }); };
  // far enough away that every point shows, with room round the edge: [left, right, top, bottom]
  function fit(c, o, pts, pad = [16, 16, 16, 16]) { let lo = 30, hi = 6000; const ok = d => { orbit(c, { ...o, dist: d }); return pts.every(p => { const q = c.at(p); return q.d > 4 && q.x > pad[0] && q.x < c.w - pad[1] && q.y > pad[2] && q.y < c.h - pad[3]; }); }; for (let i = 0; i < 26; i++) { const m = Math.sqrt(lo * hi); if (ok(m)) hi = m; else lo = m; } orbit(c, { ...o, dist: hi }); return hi; }
  return { eye, orbit, fit };
})();
if (typeof module !== 'undefined') module.exports = { Draw3, Eye3 };
