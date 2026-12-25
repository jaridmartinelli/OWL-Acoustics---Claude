# OWL Acoustics — Progress and Readiness Dashboard

Last updated: 2026-12-23 (2D builder: four designs and a test page) · Capture Lab section as of 2026-12-21 · main app sections as of 2026-10-26 · Branch `claude/new-session-7qrh7s` · Revision: see the commit that contains this file
(artifact identity below is for that revision's debug APK).

## Readiness

| Gate (brief 06) | State |
|---|---|
| Experimental pilot | **Available, labeled experimental.** The manual and assisted-import local workflow runs end to end in JVM-rendered tests. It has not yet been run on an emulator or a phone. Automatic video reconstruction, server analysis and purchases are **not** available. |
| Software-ready for final user/device checks | **No.** Required implementation is missing (on-device observation provider, server route, billing/admin) and runtime checks are owed. |
| Full production acceptance | **No.** |

Acceptance outcomes (70 coverage rows, [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)): **PASS 26 · FAIL 8 · UNVERIFIED 23 · BLOCKED 13**.

## Feature status

Status words follow brief 02: PLANNED, PARTIAL, IMPLEMENTED, BUILD-TESTED, RUNTIME-TESTED, DEVICE-VERIFIED,
BLOCKED, EXCLUDED-DEFERRED. "BUILD-TESTED" here means JVM unit tests and/or Robolectric JVM-rendered UI tests
passed; nothing is RUNTIME-TESTED (no emulator) or DEVICE-VERIFIED.

| Area | Status | Notes |
|---|---|---|
| Project, records, reproducible build | BUILD-TESTED | Gradle wrapper, pinned versions, lint 0 errors. |
| Exact units and numeric entry | BUILD-TESTED | Rational storage, ft-in fractions, metric, unknown ≠ 0. |
| Canonical model, validation, provenance | BUILD-TESTED | Original observations stored outside undo (`evidence.json`). |
| Manual creation + starting shapes | BUILD-TESTED | 12 × 10 ft planning rectangle, L, alcove, angled. |
| Canvas editor (select-first walls, corners, split, alcove, angle, inline values, snap, pan/zoom/rotate) | BUILD-TESTED | Redesigned 2026-10-26 from mobile-only App Store/Google Play review research (docs/BUILDER_UX_RESEARCH.md rev. 2); builder has no scrolling (step bar, fixed toolbar + overflow, wall pager, wrapping panels); Room size card, keep-corners-square lengths, tape shorthand, live interpretation, walk-around Next, snapping engine with guides/haptics, drag readout, corner marks, Make 90°, nudge steps, auto-refit. Device tuning owed. |
| Windows/doors (anchors, hybrid gestures, swing tap, vertical data) | BUILD-TESTED | |
| Durable history, autosave, failure recovery, room isolation, job generations | BUILD-TESTED | JVM fault injection; Android disk behaviour owed. |
| Room management (create/open/rename/confirmed delete) | BUILD-TESTED | |
| Ceilings (7 shapes, 3 details) + shared 3D + 3D→2D correction | BUILD-TESTED | Curved/sloped-transition surfaces excluded from reflections (documented). |
| Purpose/setup (10 profiles, arrangements, locks, keep-clear) | BUILD-TESTED | |
| Free placement optimisation | BUILD-TESTED | Geometric criteria only (C-17); subwoofer placement not optimised. |
| Reflections, SBIR, rectangular modes, capability table | BUILD-TESTED | |
| Recommendations (buy nothing, item limit, full, exclusions) | PARTIAL | Quantitative benefit and money budget BLOCKED (B-02, B-03). |
| Catalog geometry (incl. A/B diffuser from drawing) | IMPLEMENTED | No coefficients or prices (by design until supplied). |
| Video capture (silent, private, 60 s, delete) | IMPLEMENTED | Not run on hardware (BLOCKED: no device/emulator). |
| On-device observation provider / guidance overlay / targeted recapture | PLANNED | No component selected/validated yet (C-21). No stub is presented as a scanner. |
| Optional AR/depth | PLANNED | Not required by the main flow. |
| Server-assisted analysis | PARTIAL | Contract + conservative import tested; client transport and backend BLOCKED (B-07). |
| Floor-plan import (image/PDF, page, calibration, conflicts, recalibration, tracing, source deletion) | IMPLEMENTED | Domain BUILD-TESTED; screen not yet exercised in rendered tests. |
| Expert services / purchases / admin | PARTIAL | State machine and immutable terms tested with fake verification; live provider/admin BLOCKED (B-04, B-05). |
| Backup/transfer exclusions, permissions | IMPLEMENTED | Manifest verified in the APK; OS behaviour test owed. |
| Accessibility (semantics, list/step alternatives, non-colour cues) | IMPLEMENTED | TalkBack/large-text verification owed. |
| Final logo | BLOCKED | B-01: provisional text wordmark and "DEV" launcher glyph are labeled provisional. |

## Evidence for this revision

- Tests: **105 executed, 0 failed — 98 domain JVM tests + 7 Robolectric JVM-rendered UI tests (incl. persona builder test and a no-scroll check at 360×640 dp); UI suite passed 3 consecutive reruns.**
- Lint (`:app:lintDebug`): 0 errors, 1 warning (`ObsoleteSdkInt` on `mipmap-anydpi-v26`; renaming the folder made AAPT
  fail to find the adaptive icon, so the folder is kept — E-003), 1 hint (monochrome icon present).
- Clean-clone rebuild (F-04): **PASS — fresh clone of revision 7fc608b with an empty Gradle home ran tests, lint and assembleDebug successfully. APK bytes differ between builds (not configured for byte-identical output).**
- F-37 long-history workload (JVM host, not a device): 1,750 committed edits, 12 vertices, 6 openings; median commit
  1.29 ms, p95 5.99 ms, reopen 282 ms (latest run; earlier run 1.26 / 2.02 / 520 ms), ~2.8 MB on disk. No history cap.
- APK: `app/build/outputs/apk/debug/app-debug.apk` · package `com.owlacoustics.roomplanner.dev` · versionCode 1 ·
  versionName 0.1.0-dev · min/target SDK 26/36 · permissions: CAMERA only · `allowBackup=false` with
  data-extraction and legacy full-backup exclusions · signer: Android Debug (this build machine) ·
  signer certificate SHA-256 `a574fd584735a1669087c1a0f5541b91f512f6d3def2243313324d929ffc8fb3` · APK SHA-256 `0b97c6a91fb4ec4b2de4c83e2a0e3c65ad091d291bce0c55f0416fdf55e1f0df` (built from the committed tree of this revision; rebuilding gives different bytes).
- APK scan: no RECORD_AUDIO, no brief/records files, no API keys, no supplier identities.

## Incidents (consequential, logged once)

| ID | What happened | Cause | Fix / prevention | Verified by |
|---|---|---|---|---|
| I-01 | New edit after undo could reuse the discarded entry's sequence number, making the store treat a new branch as an append. | Sequence derived from kept entries only. | Sequence = max over all entries + 1. | PersistenceTest branch tests |
| I-02 | A failed head write after an append left an extra history line that later appends would misalign. | Store relied on line counts only. | Head records committed byte length; appends truncate stale bytes first; load repairs. | `failedHeadRenameThenSuccessfulCommitStaysConsistent`, `interruptedAppendBytesAreIgnoredAndRepaired` |
| I-03 | `3/4"` parsed as 3 then failed. | Regex alternation tried whole numbers before bare fractions. | Fraction alternative first. | UnitsTest |
| I-04 | Retrying an already submitted service request was rejected instead of being idempotent. | State check ran before the idempotency check. | Check existing request first. | ServicesCaptureImportTest |
| I-05 | Zoom/snap overlay covered the room's top-right corner, stealing corner drags. | Controls overlaid on the canvas. | Moved to a toolbar strip outside the canvas. | EditorUiTest corner drag |
| I-06 | A centred window's touch band overlapped the wall's length label. | Label offset 16 dp inside the 22 dp opening band; labels hit-tested first. | Labels at 32 dp; openings hit-tested before labels. | EditorUiTest window drag |
| I-08 | Listing rooms while another room session was committing could truncate the in-flight history line and corrupt the room. | `RoomStore.load()` "repaired" trailing bytes. | Loading is read-only; repair happens at the next append via the committed byte length; open rooms are listed from their live session; one retry if an epoch switch races a read. | `concurrentListingDuringCommitsNeverCorruptsHistory` |
| I-09 | For the few ms of a write, the state already showed the new edit with no pending flag, so the UI could say "Saved" before bytes were durable. | Attempted state published before the write without a marker. | `writing` flag; `saved` requires no failed and no in-progress write; Undo/Redo wait for it. | PersistenceTest, EditorUiTest |
| I-10 | Typing one real wall length tilted the next wall (rectangle → trapezoid); `11 6 1/4` was rejected; a typed edit could push corners off-screen. | Far-corner-only length rule; strict parser; fixed view. | E-006, E-008, E-009. | BuilderUxTest, persona UI test |
| I-07 | Text fields inside `AlertDialog` never reach idle under Robolectric. | Test-environment behaviour (dialogs without text fields work). | Room naming and rename are inline (no modal), which also suits the brief. | EditorUiTest |

Environment notes: Maven Central HTTP 429 through shared egress (E-001, mirror added); no `/dev/kvm`, so no
emulator (E-002).

## 2D builder redesign (U-20, U-21, U-22)

| Item | Status | Notes |
|---|---|---|
| Requirements | WAITING ON OWNER | Assistant's draft, 15 points: `docs/BUILDER_2D_FA_JM.md` section 1. Not approved. |
| Design A "Draw your room" | PROTOTYPE (web page) | https://claude.ai/artifact/QypBBNNNbu2fYvWRwyeeex · 32 of 32 journeys pass in a phone-sized browser. |
| Design B "Face each wall" | PROTOTYPE (web page) | https://claude.ai/artifact/TvqsnHkPEfw9CPbLtdxgMJ · 40 of 40. |
| Design C "One thumb" | PROTOTYPE (web page) | https://claude.ai/artifact/WNogdnrQ3U3xcrwmQfKzjB · 43 of 43. |
| Design D "From the doorway" | PROTOTYPE (web page) | https://claude.ai/artifact/NNxMP5YERHk9DovhurGr4E · 46 of 46. |
| Test page, 14 small tests | READY, WAITING ON OWNER | https://claude.ai/artifact/AucchfKMUajYic9NNcrBAQ · run end to end by programs. Results are saved where the assistant can read them. |
| "A 10-year-old, first time, under 2 minutes" | NOT PROVEN | No person has tried any design. Test "Someone who has never seen it". |
| Choice of a design, a mix, or none | WAITING ON OWNER | Options in section 10 of the document. |
| Screen reader | NOT READY | Every control has a name, but steps are not announced. On the to-build list. |
| Android builder | UNCHANGED | Changes only after the choice. |

## Capture Lab (separate test app, `:lab`)

Not part of the main app's acceptance rows. It exists so the owner can compare camera capture methods on a phone.

| Item | Status | Notes |
|---|---|---|
| Methods 1, 2, 4, 5, 6, 7 and the tape-measure scorecard | IMPLEMENTED | Maths BUILD-TESTED on the JVM; screens never run on a device. |
| Method 8 · Camera scan (2026-11-11, E-013; replaces the 0.2.0 tracing screen) | IMPLEMENTED | Live automatic floor/wall/ceiling detection, Add/Subtract brush, anchors, number pad, 3D model, widest lens. Geometry model BUILD-TESTED (JVM); the screen, detection, lens choice and brush have **no rendered tests and have not been verified on a phone**. Lab 0.3.2; first phone test (owner recording, 0.3.1) showed the screen running and the mesh growing, but a spiky boundary and the header under the status bar, both addressed in 0.3.2. |
| Method 8 · Walk mode (ARCore tracking) | PLANNED | Shown disabled in the test switches. Solver accepts tracked positions (unit-tested); the ARCore camera feed is not written. |
| Method 8 · door/window heights | BLOCKED | Owner decision U-06 not answered. |
| Method 8 · hand-off to the main app's 2D builder | PLANNED | The lab saves to its own scorecard only. |
| Method 3 · server video analysis | EXCLUDED-DEFERRED | Paused by the owner. |
| Method 9 · VGGT scan (2026-11-30, U-11–U-14) | IMPLEMENTED | 8 photos → 8-bit VGGT-1B-Commercial on the phone (ONNX Runtime CPU) → RoomFinder (floor/ceiling/walls) → size from the typed ceiling height (8' 0" pre-filled), or one typed wall if no ceiling is found. Model imported with a file picker (1.81 GB, private Hugging Face repo). Pose decoding, room finder (rectangle, L-shape, alcove) and raw-file format BUILD-TESTED (JVM); result panel BUILD-TESTED rendered (Robolectric); model accuracy vs full precision measured on a computer (depth 0.13 %, camera 0.06°). **Never run on a phone; no tape-measure comparison yet.** |
| Method 10A · ARCore live + VGGT (2026-12-06, U-15) | IMPLEMENTED | ARCore's tracked planes drawn live (green walls, white floor/ceiling) while the person turns; 8 photos taken automatically (one per 45° of turn, only while turning ≤ 15°/s) from ARCore's camera image with ARCore's lens values; VGGT after the turn; size from the typed ceiling, plus ARCore's metres from its tracked camera positions shown as a cross-check when the phone moved ≥ 10 cm. Auto-capture, picture conversion and scale check BUILD-TESTED (JVM). Uses ARCore's main camera (narrower than the 0.6× lens used by 9/10B), so neighbouring photos overlap less. **Never run on a phone.** |
| Method 10B · Live mesh + VGGT (2026-12-06, U-15) | IMPLEMENTED | Method 8's live floor/wall/ceiling mesh while the person turns; 8 photos taken automatically from the same camera feed (0.6× lens); VGGT after the turn. Photo orientation and scaling BUILD-TESTED rendered (Robolectric). **Never run on a phone.** |
| Method 10C · VGGT builds the mesh, 2 photos at a time (2026-12-07, U-15, E-015) | IMPLEMENTED | Photos taken automatically as in 10B (0.6× lens); after each new photo the 2-photo VGGT (252 × 336, same 8-bit weights, graph bundled in the APK) runs on the last two photos and the wire mesh over the camera grows; the closing pair (photo 8, photo 1) spreads the drift; size from the typed ceiling; the full 8-photo VGGT can then run on the same photos for comparison. Joining BUILD-TESTED (JVM, synthetic room) and equal to the Python copy on 9 real runs; app model code equal to Python on a computer; photo packing BUILD-TESTED rendered (Robolectric). On Hypersim the 2-photo steps had 10–32 % 3D error vs 3–8 % for the 8-photo model (`tools/vggt_room/results/pair_eval_hypersim.md`). The 10C screen has no rendered test. **Never run on a phone.** |
| Method 11 · Live shape (2026-12-25, U-31, E-020) | IMPLEMENTED | ARCore tracking + ARCore depth + on-phone Depth Anything V2 Small joined into floor, walls and ceiling drawn live over the camera (panel A look, one-foot grid, no sizes), no taps, no photos, nothing uploaded. Shape finder BUILD-TESTED on simulated rooms (15 JVM tests: blank walls, L-shape, cut corner, 5° wall, furniture, drift); screen BUILD-TESTED rendered (Robolectric, 12 tests); frame-to-grid mapping JVM-tested (3). Emulator walk in CI (Google's emulator ARCore): screen, buttons and dialogs work, 300 random taps no crash; ARCore cannot load on the Intel emulator, so tracking and depth are untested. CI APK: `com.owlacoustics.capturelab.dev.live` "OWL Lab Live", signed with `lab/ci-debug.keystore`. **Never run on a phone.** |
| Method 10D · VGGT on a GPU server (U-15, U-16, E-016) | PARTIAL | Internet allowed for 10D (U-16). Service (`server/owl_vggt`: full-precision VGGT-1B-Commercial on all photos so far, access key, photos in memory only) and the phone-side client (`:vggtremote`, not yet in the lab APK) IMPLEMENTED and BUILD-TESTED end to end on this computer's CPU (`server/owl_vggt/results/local_cpu_check.txt`; client protocol 5 JVM tests). Not written yet: the 10D screen, the hosting start files. Waits on the owner: which free test option, and how the APK gets internet. No GPU run yet. On hold since 2026-12-21 while the owner chooses an instant-mesh option (U-17, E-017). |

Lab artifact (2026-12-07): `owl-capture-lab-0.5.2.apk` (sent to the owner; not committed) · package
`com.owlacoustics.capturelab.dev` · versionCode 15 · versionName 0.5.2-lab · debug-signed, same certificate as 0.4.6
(SHA-256 `9de7fc5252e5a9e74437aedafd09760fea1f1577cf9ce793ecb90bd6a91681a0`), so it installs over 0.5.1 and keeps the
imported model · 103,043,311 bytes · APK SHA-256 `0add78be126f3d1f3bc81ddeb18deff42cf2c3b9086ed7f13077daf3edfc8468`.
Permissions: camera only (U-14). Adds method 10C (U-15, E-015) with the 2-photo graph (27.5 MB) and the VGGT licence text
inside the APK; built with `owl.pairGraph` set (see `tools/vggt_room/README.md`). Checks at this revision: domain 157
tests (2 skipped: a phone run; real 2-photo output, run separately on 9 cases, passed), vggtrun 9 (2 skipped: need the
model files; run separately, passed), lab 6 (rendered); lint 0 errors in lab; no-network check passed. Not run on Android.

Previous lab artifact (2026-12-06): `owl-capture-lab-0.5.1.apk` (sent to the owner; not committed) · package
`com.owlacoustics.capturelab.dev` · versionCode 14 · versionName 0.5.1-lab · debug-signed, same certificate as 0.4.6
(SHA-256 `9de7fc5252e5a9e74437aedafd09760fea1f1577cf9ce793ecb90bd6a91681a0`), so it installs over 0.4.6 and keeps the
imported model · APK SHA-256 `106a883d962d2365f49976e9087926373f1a2ade6e1c41318e5a074f997e1caf`. Permissions: camera
only (U-14). Adds methods 10A and 10B (U-15). Checks at this revision: domain 147 tests (1 skipped: needs a phone run),
vggtrun 8 (1 skipped: needs the model), lab 5 (rendered); lint 0 errors in lab. Not run on Android.

Previous lab artifact (2026-12-06): `owl-capture-lab-0.4.6.apk` (sent to the owner; not committed) · package
`com.owlacoustics.capturelab.dev` · versionCode 12 · versionName 0.4.6-lab · debug-signed (certificate SHA-256
`9de7fc5252e5a9e74437aedafd09760fea1f1577cf9ce793ecb90bd6a91681a0`; cannot update 0.3.x in place) · APK SHA-256
`3c067ca4f10dcee5b9a2f6ee7b1a6ebbefbb931c68c4d149433f3a3f93acbd49`. Permissions: camera only (U-14). Method 9: phone lens
values (E-014), right-angle outline, top view, Share run; Import accepts the weights whole or in 4 parts and checks
SHA-256. Model code moved to `:vggtrun` (no Android) and run with the real 1.81 GB phone model on a computer:
identical output to the Python run (`tools/vggt_room/results/app_code_real_model_check.txt`). Checks at this revision:
domain 140 tests (1 skipped: needs a phone run), vggtrun 6 (1 skipped: needs the model; run separately, passed), lab 3
rendered tests, app 7; lint 0 errors in lab and app. Not run on Android.

Previous lab artifact (2026-11-11): `dist/OWL-Capture-Lab-0.3.2-lab-debug.apk` (not committed) · package
`com.owlacoustics.capturelab.dev` · versionCode 5 · versionName 0.3.2-lab · arm64-v8a · debug-signed (same key as before) ·
APK SHA-256 `854d49cb5ea59ae39373512f7c0c60cd84dc795ba5077dccfb9d99b385d975e1` (rebuilding gives different bytes). Built from the revision that contains this file.
Checks at that revision: domain tests passing, lab lint 0 errors; the lab has no rendered tests.

Simulated figures for method 8 (not device measurements): with 0.3° of tracing error per point, the worst wall after
one typed wall was within 2.3 in in 95% of 400 simulated runs (largest 4.1 in). With only the assumed 8 ft ceiling the
result is off by the ratio of the real ceiling to 8 ft (a 9 ft ceiling reads every wall about 10% short). Ignoring the
distance between the phone and the turning point shrinks the room by about twice that distance.

## Blockers and exact missing inputs

| ID | Missing input | Blocks | Owner | Independent work continuing |
|---|---|---|---|---|
| B-01 | Final approved OWL Acoustics logo file; exact diffuser per-step profile if ever needed | Final branding | Owner | Provisional labeled wordmark |
| B-02 | Validated product-specific absorption/diffusion data with mounting context | Quantitative treatment benefit/quantity | Owner | Geometric locations, physical fit |
| B-03 | Retail prices and currency | Money budget, cost totals | Owner | Item-count budget |
| B-04 | Service package names, inclusions, terms, prices, fulfilment operation, publication approval | Expert-service offers | Owner | State machine, request binding |
| B-05 | Billing provider/route decision per current official distribution rules; sandbox credentials; admin owner | Checkout, verification, admin | Owner | Fake-verifier tests |
| B-06 | Definition of any additional personal consultation | That category | Owner | Kept unavailable |
| B-07 | AI service URL, user auth flow, backend credentials/model config, consent text, retention policy, cost/rate limits | Server-assisted capture analysis | Owner | Contract + conservative import |
| B-08 | Any justified quantitative purpose targets | Target-dependent scoring | Owner/evidence | Geometric criteria only |
| B-09 | Release namespace, owner signing key, distribution route | Publication | Owner | Dev APK |
| B-10 | Representative device and physical reference measurements; emulator host with KVM | Runtime/device/accuracy evidence | Owner / environment | JVM evidence |

Also needed for F-07…F-13: selection of a commercially compatible on-device tracking/segmentation component with
license, performance and representative-accuracy evidence (engineering task, not an owner decision).

## Next work (in order)

1. Run the APK on an emulator host with KVM (or an authorised device): smoke test, F-05/F-06/F-61 camera, F-32 process
   death, F-62 OnePlus Open folded/unfolded, F-63 TalkBack/large text.
2. Rendered tests for import (F-15) and storage-failure banner (F-35 UI).
3. Evaluate on-device observation components (license, accuracy on representative clips) and implement the provider,
   guidance overlay and targeted recapture (F-07…F-13, F-65).
4. With B-07: HTTPS client, consent UI, frame extraction, backend service; with B-04/B-05: provider integration and
   admin.
5. AGP 9 / newer library migration (tracked engineering item).
