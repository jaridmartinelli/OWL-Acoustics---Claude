# OWL Acoustics — Decisions, Defaults and Requirements Closure

Authority order (brief 02): newest explicit user decision → approved decisions → supplied requirements
(`brief/03`–`brief/08`) / `docs/OWL_MASTER_SPEC.md`. Entries written by the assistant are labeled
**ENG** (engineering choice) and cannot approve a scope change or erase a requirement. Entries labeled
**BRIEF** restate the supplied brief. Owner decisions received after the brief are listed in section 1 (and, for
earlier ones, as "Owner instruction/request" entries in the engineering log).

## 1. Explicit owner decisions

| ID | Date | Decision | Source |
|----|------|----------|--------|
| U-00 | 2026-10-25 | The complete fresh-build brief (sections 01–08, D-01…D-20, B-01…B-10, F-01…F-70) is the baseline. | Supplied handoff package (checksums match `brief/Package_Manifest.json`) |
| U-01 | 2026-11-10 | Camera trace capture: on the camera view the user draws the floor boundary (blue) and the ceiling boundary (yellow) with a finger; the line behaves like Photoshop's magnetic lasso (clings to the edge); boundaries stay where they were drawn as the phone moves; floor, walls (green) and ceiling are meshed in real time. Boundary look: a thick glowing line in the spirit of the owner's reference screenshot, not a copy. | Owner messages and mockups |
| U-02 | 2026-11-10 | Required controls: Undo, Redo, Floor / Ceiling selector (selecting one locks the other; **no Wall selector**: walls are whatever is not floor or ceiling), tap a measurement to type it on the picture, one delete action for points, Restart with a confirmation that Undo still reverses, Save. | Owner messages |
| U-03 | 2026-11-10 | Points are squares. One kind of point with two jobs: a corner bends the line and shapes the room; a marker sits on a straight line and marks a hard boundary so a measurement can be typed between neighbours. | Owner mockup; proposal accepted |
| U-04 | 2026-11-10 | Scale: the ceiling is assumed 8 ft unless specified, so there is always a base. A typed measurement defines the grid and recalibrates the whole room at once. Once one measurement besides the ceiling default is entered, all measurements show on the grid, updating while the boundary is drawn. Target: within ±6 in. | Owner message |
| U-05 | 2026-11-10 | Accepted proposals: a typed size beats the assumed ceiling and the app reports and flags the ceiling it implies; ask for the longest wall first; typed sizes are marked locked. Touch-and-feel choices are delegated to engineering, to be made from research (`docs/CAPTURE_TRACE_UX_RESEARCH.md`). | "I like the changes you suggested"; "handle the touch and feel using research" |
| U-06 | 2026-11-10 | **Open (not answered):** how door and window heights are captured in the camera view (+ Door / Window button, Wall mode, floor markers, or 2D builder only). Not built. Marker points already give positions along a wall. | Asked twice; no answer yet |
| U-07 | 2026-11-11 | After trying lab 0.2.0 the owner replaced line tracing. The app must find floor, walls and ceiling by itself, live, with no freezing and no Start button; nothing has to be "closed" for the mesh to show. Touch is a correction brush like Photoshop's Quick Selection: Add by default, a toggle to Subtract, and Subtract strokes are remembered so Add does not take that area again; no threshold setting. Hidden floor edges are worked out from room geometry (delegated). Large square anchors at corners. Widest lens (0.6×) by default. Layout follows the owner's mockups: header with Restart, Floor / Wall / Ceiling / 3D, Undo / Redo / Save, number pad on the measurement, hold a point for actions, 3D model only on request. Doors and windows left out, except as a possible 6' 8" scale reference. Fable usage only on method 8 (2026-11-18 owner clarification: this was for that task, not a standing rule; model choice per task is the owner's); no mockups, stills or simulated pictures. | Owner messages, mockups, screen recording |
| U-08 | 2026-11-17 | Research rule: show every option, including non-commercial, gated or proprietary ones, with licence status as information; never filter options out on the owner's behalf. Flag concerns (licence, cost, inefficiency, misunderstanding) every time, and do not act on them without the owner's decision. The owner may study, evaluate, seek licences or partnerships, or build alternatives. | Owner message |
| U-09 | 2026-11-18 | Owner: "use the best combination and start building" (capability-ranked list, licences as information). Built here: VGGT-1B-Commercial (shape) + MapAnything default checkpoint (real-world size; CC BY-NC, test only until the owner arranges a licence or switches to the Apache checkpoint) + Open3D (walls). Waiting on the owner: SAM 3 access (gated, owner's Hugging Face account) for labels and doors/windows; a CUDA GPU for SpatialLM (needs CUDA 12.4, cannot run here); ARCore later on the phone. | Owner message |
| U-10 | 2026-11-18 | A server is acceptable for capture/processing when its benefits outweigh its cost. The brief's "local editing needs no login/server/AR" applies to editing, not to an optional server-assisted capture. Direction under discussion: phone captures live, VGGT runs on a GPU elsewhere and sends walls back. | Owner message |
| U-11 | 2026-11-19 | On-device VGGT, compression route A: QuantVGGT method (Apache-2.0 code) at W8A8, applied to VGGT-1B-Commercial with our own calibration; B (add QVGGT W4A16 ideas) and C (W4A4) deferred. Model: Opus 5.5 (Fable unavailable). Accuracy and phone speed unproven until measured. | Owner message; docs/VGGT_QUANT_RESEARCH.md |
| U-12 | 2026-11-29 | Scale for the VGGT scan comes from a ceiling height the user enters (8' 0" pre-filled, editable); start the mobile version now without waiting for the owner's room video. The video and tape remain the accuracy check before any accuracy claim. If the ceiling plane is not found, the app asks for one wall length instead (no silent guess). | Owner message |
| U-13 | 2026-11-30 | Phone model delivery for testing: private Hugging Face repository OWL-Acoustics/owl-vggt-phone (model + Meta VGGT licence). The app imports the two files with a file picker. Owner chose to keep using a write token that had appeared in chat (risk explained). How real users get the model stays open. 2026-12-06 (owner: one link for everything): `owl-vggt-test.zip` in the same private repository holds Capture Lab 0.4.6, both model files and the licence (SHA-256 463481ba…19e4d7). | Owner messages |
| U-14 | 2026-12-01 | Remove ONNX Runtime's telemetry from Capture Lab: no internet or network-state permission, no TelemetryInitializer, telemetry switched off in code; the build fails if they return. Found 2026-11-30: present in every lab build since 2026-10-27 (ONNX Runtime 1.31.1 adds them); what it sent was not verified. The main app does not use ONNX Runtime. | Owner message |
| U-15 | 2026-12-06 | VGGT capture is live: photos are taken automatically while the person turns (no taps), and a wire mesh fills in live during the turn. Owner wants all four live options as separate Capture Lab methods to test personally: 10A ARCore live planes + automatic photos + VGGT (ARCore's own scale shown as a cross-check); 10B method 8's live mesh + automatic photos + VGGT; 10C progressive small VGGT on the phone (mesh grows step by step); 10D VGGT on a rented GPU server with frames sent from the phone. 10D needs internet for that method (U-14) and a paid GPU provider: both are the owner's choice, asked when 10D is reached. | Owner messages |
| U-16 | 2026-12-07 | 10D may use the internet (exception to U-14, for 10D only). For the first test, find a way to run it reliably without paying; if there is no equivalent free way, say so. Paying later (that service's paid tier or another provider) is acceptable once the owner has chosen the method. Still open: which free option, and whether the internet permission goes into the lab APK or a separate 10D APK. Owner, same day, on 10C and the network: "It can be transitioned to wifi if it improves the live wire frame building" (planned as 10D: a GPU re-runs VGGT on all photos so far after each new photo). | Owner messages |
| U-17 | 2026-12-21 | Owner: "This isn't working. I want the mesh to immediately pickup the geometry of the room without me having to tap anything and drag my phone to confirm. Is there no way we can use a phone to map geometry easily??" Requirement: floor, walls and ceiling appear in the live mesh as soon as the camera sees them, with no taps and no hold-still or slow-turn step before anything shows. Options were set out the same day (E-017). **Open:** which option to build. The 10D free-test question (U-16) is on hold until then. | Owner message |
| U-18 | 2026-12-21 | Owner: "I don't want to use pictures, I want to use live video." Capture works on the live video stream only: no photo-taking step, no photo counter, no turn-to-next-photo prompts. Any processing reads video frames continuously in the background. | Owner message |
| U-19 | 2026-12-21 | Owner chose "Both 11 and 6": method 11 (single-frame depth on the phone's AI chip from live video, instant estimated mesh, no taps, no photos) plus the GPU server correcting it in the background from streamed video frames (measured depth, seconds behind). Still open: which free GPU option for the first test (U-16), and how the APK gets internet. | Owner message |
| U-20 | 2026-12-22 | Redesign the 2D builder: two drastically different, polished versions (DDS 2) as artifacts for the owner to test, made with UF, UFI, FA and JM, with a second JM pass at the end. Goal, owner's words: "easy enough that a 10 year old using the app for the first time could build their room in under 2 minutes". Special attention to snapping, magnetic tuning, alignment and smart secondary buttons. No copies of what exists, and no niche functions "that only 3% of the users need" if they crowd or confuse the screen. The existing builder requirements are not used for this: "Don't read existing build requirements, make your own requirementsand show me." **Open:** the assistant's draft requirements (shown in chat 2026-12-22) are not approved yet, and no design is chosen. The Android builder stays as it is until then. JM and FA are saved in `docs/OWNER_MODES.md`. | Owner messages; `docs/BUILDER_2D_FA_JM.md` |
| U-21 | 2026-12-23 | Owner: "I like what you came up with, give me 2 more dds versions". Two more drastically different 2D-builder designs, C "One thumb" and D "From the doorway", made the same day. A and B keep their design for comparison; only faults are repaired in them, and each repair is reported. **Open:** which design goes on. | Owner message |
| U-22 | 2026-12-23 | Owner: "I want to test everything you are unsure about". The assistant's reading, told to the owner and not contradicted so far: the assistant settles what a program can settle, and gives the owner one small test for each other open question. Result: a test page with 14 tests that measures by itself and saves the results where the assistant can read them (`docs/BUILDER_2D_FA_JM.md` section 8). It covers the 2D builder. Not in it: method 11 (no code yet) and the free GPU server (owner's choice open). **Open:** the owner's results. | Owner message |
| U-23 | 2026-12-24 | Owner, with one picture ("3D opens only when requested"): "I like be add slant that drags to the right location. I like the draw feature as an alternative way of mocking up a room. I like the settings for the snapping and magnet settings here [OWL Builder Concepts, artifact 7abd2f9f] on #2. I like the 3D mini model that gets shown with a toggle (uploaded photo) and the full version that floats that I can move around with my finger. I want to combine that 3d version with the new rotating wall version (number 2) that allows you to turn towards a wall and also edit its size. I want to use the first measurements alignment we went over recently that shows the distance between other boundaries that update in real time." The assistant's reading, told to the owner the same day: (1) the slanted corner you carry to its corner, from design D; (2) drawing the outline with a finger, from design A, as the second way to start; (3) #2 "Paper" on the linked page: its snapping values and look (that page has no settings screen; all seven designs there share one set of snapping rules); (4) part A of the picture as a small 3D model behind a "3D" button, part B as the large model turned with a finger; (5) design B "Face each wall" is the base; (6) "Inline", the first of the three views in the owner's Alignment Guides file. Built as a new design E; A to D stay as they are. **Open:** the points in `docs/BUILDER_2D_FA_JM.md` section 10. | Owner message |
| U-24 | 2026-12-24 | Owner, with a photo of their own page "OWL mode D room lab" (chatgpt.site link in the chat): "This was 90% there. It lacks some of the features I just named but the functionality and features are present. I can't stand when measurements don't show up on the line in which they represent though, so any measurement that shows or is clicked at the top or bottom or edited off screen needs to be replaced with a system that doesn't do that AND doesn't move the text box when the keyboard gets pushed up to manually enter coordinates. Anything that can be typed manually in fact needs to not move it's text field box because the keyboard pops up, it should stay where it is and the design should account for that before allowing a user to tap a measurement where the keyboard would pop-up. The uploaded photo is for you to see the fields that are present. It's important to note that the bar on the right is dynamic and some features collapsible. This allows for the canvas to be shown while also allowing for many different features." **Changes U-23:** the owner's page is the base of design E instead of design B; the features of U-23 are added to it. **Binding for every design from now on:** (1) a measurement is shown, tapped and edited on the line it measures, nowhere else; (2) a typed field never moves because of a keyboard; the keyboard's place is kept free of measurements beforehand. Fields in the photo: width and length at the top (these break rule 1 and go), doors and windows, a bar on the right that can be hidden (square, L, U and T room, pen for walls), one-hand mode, delete, corner, length lock, position lock, undo, redo, paste, 3D, share, export, floors. The owner allowed the address the same day; the page was read in full. Found there: width and length at the top and three fields under the plan (against rule 1); the fields move when the phone keyboard opens (against rule 2); typing a wall length moves only one corner, so the room becomes crooked; it has no carried slant, no freehand drawing, no 90/45 degree snapping, no live distances on the lines, no 3D that turns with a finger and no facing of a wall. | Owner message |
| U-25 | 2026-12-25 | Owner, after seeing pictures of design E: "I can tell you from the screenshots, I can't stand the keyboard for the 1/16 and regular number pad. That needs to be optimized. / I can also tell you that the places where I tap are not nearly large enough. It should be very easy to tap and move walls because the handle is large. / One hand should be assumed. If you want to make a different version in settings that's fine, but keep that shit in settings and make sure the difference in robust enough between the two to warrant having it. / I hate the layout colors and font. I want proxima nova font and I want it clean and tidy. The interface doesn't need to be exactly like what I sent you, organize and group it accordingly. I want the canvas light or dark mode, which can be changed in settings." **Rules from this, for every design from now on:** (1) number entry is one large, normal number pad, fractions down to 1/16 without a wall of fraction keys; (2) touch places are large and look large, walls above all; (3) one-handed use is the design, not a mode: no one-hand button on the drawing, a second version only in Settings and only if it really differs; (4) font Proxima Nova; (5) clean, tidy, grouped by purpose, the owner's own page is no longer the template for the look; (6) canvas light or dark, chosen in Settings. U-23 and U-24 stay in force (features, numbers on their line, a typed field never moves). | Owner message |
| U-26 | 2026-12-25 | Owner, while trying design E: "My finger is getting in the way of seeing the numbers and angles as I'm editing them, make sure to adjust for that. / Why isn't slanted wall in the shapes section ?" **Rules from this:** (1) a number or an angle that changes while something is moved is never under the finger or the thumb; (2) a slanted wall belongs to the shapes (my split into "Shape" and "Add" was wrong): everything that changes the outline of the room is one group, doors and windows are another. | Owner message |
| U-27 | 2026-12-25 | Owner, while design E was being rebuilt: "Don't use just inches, use ft and inches. If they type in inches over 12, convert that automatically to ft. / Make the handles ux friendly. Make the angle and shape of the handle points adjust with how the user slides their finger. You should be able to gauge the angle and position of their thumb after a few attempts and keep each point customized to their finger or thumb print." **Rules from this:** (1) sizes are shown in feet and inches; a plain number that is typed is inches, and over 12 it turns into feet and inches by itself, in the same field on the line; (2) handles fit the person: after a few attempts each handle takes the angle, the shape and the place of that person's thumb and keeps them. **Told the owner the same day:** a touch screen cannot read a thumb print; it gives the place, the size and the direction of a touch, and those are what is learned. | Owner message |
| U-31 | 2026-12-25 | Owner, on live capture: "See wire mesh on the left. Something like that would be great" (panel A of the owner's mockup "3D opens only when requested": live camera with floor, wall and ceiling grids) and "It doesn't need sizes if it can so geometry. Focus as if you only care about geometry". After the options were compared (ARCore planes, ARCore depth, on-phone AI depth, both joined, learned plane finders, VGGT), owner answered "Build it" to "Should I build the joined ARCore and AI depth capture as method 11?". **Method 11 is now:** ARCore tracking + ARCore depth + the on-phone depth model (Depth Anything V2 Small) joined into floor, walls and ceiling live, no taps, no photos, nothing uploaded (U-14 stays). Shape is the goal; sizes are shown nowhere. **Changes U-19:** the GPU server half is not needed for shape and is not built (still optional later). Numbered U-31 because U-28 to U-30 are used on the 2D builder branch (claude/project-thread-mzugos). | Owner messages (task thread) |
| U-46 | 2026-12-27 | Owner: "I was wondering if I could use a point in the middle of my screen to trace around the parameters of my floor and/or the parameters of my ceiling, tapping \"done\" Everytime I change direction with the line. Once I connect the entire line back to its original spot, it then builds the room by assuming its height. Is 8.1 ft" / "I would like to tray both, in fact, if I could just make a 3d box, that might be even better. I'm not sure until i try it" / sticky-targeting: "after I hit done, I want it to recognize the boundary and place the point to where I probably meant for it to be. That setting should be able to be turned off or made more aggressive. I'd say 3 settings" / "remember where I pin, that way if I have to move, the line stays pinned" / hidden corners, ghost corner or live 3D: "I want to test them all." **Built as lab methods 12 Floor trace, 13 Ceiling trace, 14 3D box (lab 0.5.5, E-022).** Sticky levels Off / Normal / Strong; hidden-corner help Ghost corner + live 3D / Ghost only / Live 3D only / Off, all switchable. Numbering: U-46 is the next number after U-45 on the builder branch (`claude/project-thread-mzugos`) as of this date. | Owner's messages, Dec 27 |

## 2. Routine defaults carried from the brief (BRIEF)

D-01 … D-20 apply exactly as written in `brief/05_DECISIONS_AND_OPEN_ITEMS.txt`. They are reversible
engineering defaults, not owner approvals.

## 3. Requirements discovery and closure table (section 08, performed once on 2026-10-26)

Classification key: **REQ** established requirement · **ENG** delegated engineering choice ·
**ROOM** room-specific input collected in the app · **CFG** asset/configuration input (schema now,
live operation unavailable until supplied) · **EMP** empirical verification owed · **OWN** unresolved
material owner decision.

| # | Requirement / acceptance | Gap or ambiguity | Class | Resolution / exact missing input | Affected operation | Owner | Verification | Independent work |
|---|---|---|---|---|---|---|---|---|
| C-01 | F-01–F-04 | Toolchain versions | ENG | AGP 8.13.2, Gradle 8.14.3 wrapper, Kotlin 2.2.21, Compose BOM 2025.10.01, CameraX 1.5.1, compileSdk/targetSdk 36, minSdk 26, JDK 21 host (bytecode 17). Chosen as the newest line verified end-to-end in this environment; AGP 9 migration tracked as later work. | Build | ENG | Gradle build/test/lint logs | All |
| C-02 | F-03, B-09 | Signing | ENG/CFG | Debug builds use this environment's freshly generated Android debug key (dev only). Release signing: **missing input** owner-controlled keystore + namespace. Release build stays unsigned. | Publication | Owner | `apksigner verify --print-certs` | Dev APK |
| C-03 | §4, F-22 | "Exact" entered values | ENG | Lengths are parsed into exact rationals (BigInteger num/den) in metres using exact factors 1 in = 0.0254 m, 1 ft = 0.3048 m; original text + unit kept. Coordinates are finite `Double` metres. Display reformats from the exact value when the coordinate still equals it (tolerance 1e-9 m), otherwise from the coordinate. Display fractions: 1/16 in (formatting only). | Units, inline editing | ENG | Unit tests (round trips, mixed ft-in, zero denominators, non-finite) | — |
| C-04 | §4, F-18, F-23 | Numerical tolerance | ENG | Geometric robustness epsilon 1e-9 m; zero-length edge threshold 1e-6 m; these are arithmetic tolerances, not physical accuracy. | Validation | ENG | Unit tests | — |
| C-05 | §4, F-18 | Wall identity | ENG | Outline = ordered vertex list (CCW normalised on commit); wall *i* runs vertex *i* → *i+1*; each wall has a stable ID stored with its start vertex. Split keeps the original ID on the first half; new ID for the second. Openings re-attach by absolute position along the original wall. | Editor, openings | ENG | Unit tests | — |
| C-06 | §5.1, F-19/F-20 | Wall actions | REQ+ENG | Tap selects; action chips (Move wall, Split, Add alcove, Add window, Add door, Length/angle) must be chosen before a wall drag changes geometry. Corner handles are always draggable. Move wall translates along its normal and keeps neighbour directions where possible (neighbour endpoints slide along their own lines; if neighbours are parallel to the wall the move is rejected). | Editor | ENG | Unit + Robolectric UI tests | — |
| C-07 | §5.2, D-05 | Exact length / bearing | BRIEF | Start corner anchored, far corner moves along the wall direction (length) or rotates about the start corner (angle); neighbour wall updates are visible live; locked vertices reject the edit with an explanation. | Editor | ENG | Unit tests | — |
| C-08 | §5.3–5.5, D-06–D-08 | Opening arithmetic | BRIEF | left + width + right = wall length, local direction = wall start→end IDs. Invalid exact entry rejected with prior value intact. Drag previews clamp at nearest valid boundary. Window gestures resolved in wall tangent/normal; intent locks after touch slop; fine gain 0.25× for perpendicular modes (ENG, tunable); fine modes bypass snap. | Openings | ENG | Unit tests (intent/anchor maths) + UI tests | — |
| C-09 | §5.5, D-07 | Door handing | BRIEF | States: UNKNOWN → hinge-start/in → hinge-start/out → hinge-end/out → hinge-end/in → (cycle, never back to UNKNOWN unless reset). Diagram choice recorded as USER_ENTERED; aperture unchanged. Tap vs drag arbitration by touch slop. | Openings | ENG | Unit + UI tests | — |
| C-10 | §6, F-31–F-36 | Persistence engine | ENG | File-based transactional store per room in app-private `filesDir/rooms/<id>/`: `head.json` (schema v1: model, cursor, generation, result cache, history file pointer) written via temp-file + fsync + atomic rename; history in an append-only JSON-lines file named by epoch; branch truncation writes a new epoch file before the head switches. Evidence (`evidence.json`) is outside undo history. Unknown future schema or corrupt files are left untouched and the room is reported unreadable. Chosen over SQLite so the identical code is JVM-testable; it satisfies "recoverable atomic replacement" in brief 04 §4. | Save/reopen | ENG | JVM tests incl. injected I/O failures; Robolectric restart test | — |
| C-11 | §6, F-37 | History budget | ENG | Representative workload: 2,000 meaningful edits on a 12-vertex room with 6 openings. Budget: commit ≤ 50 ms median on JVM host, reopen ≤ 2 s JVM host; device budget re-measured on hardware. No retention cap. | History | ENG | JVM perf test (documented, not a device claim) | — |
| C-12 | §6, F-34/F-49 | Stale-job rejection | ENG | Every job carries roomId + generation + input hash. Generation is a persisted monotonic counter incremented on every commit, undo, redo, recalibration and reload; results are accepted only if roomId and generation match at completion. "Current" = result input hash equals the current model's hash for that result kind. | Analysis, capture, network | ENG | Unit tests | — |
| C-13 | §6, D-18, F-70 | Room deletion | BRIEF | Confirm dialog explains geometry, history and exclusively owned media are removed; jobs cancelled; generation tombstone prevents late results resurrecting; purchase records live in a separate store not touched by room deletion. Shared imported source deleted only when no other room references it. | Room list | ENG | Unit tests | — |
| C-14 | §7, 08 §4 | Ceiling input contracts | BRIEF+ENG | Profiles are defined in a local axis frame: axis bearing θ (user), across-coordinate measured from the polygon's minimum projection. Flat: height. Single slope: bearing of rise, low-side height and high-side height located at the polygon's extreme projections. Peaked: ridge bearing, ridge offset, ridge height, side-A eave height, side-B eave height (symmetry is an explicit "same on both sides" toggle). Flat-centre vault: plateau offset/width/height plus both eave heights. Arched: bearing, spring height, crown height, curve = circular segment / half-ellipse / sampled profile (approximation label); no default curve. Tray: base height, raised height, inset distance, transition = vertical or sloped (run). Details (dropped region, beam, coffer): plan rectangle (centre, size, bearing) + vertical dimension. Other/Special/Mixed: free notes, always an editable draft. | Ceiling, 3D, analysis | ENG | Unit tests (independent analytic heights/areas), UI tests | — |
| C-15 | §7, F-42 | 3D faithfulness | ENG | 3D mesh generated from the canonical polygon, profile and openings: walls extruded to the ceiling height function, ceiling faces from triangulated floor split at profile breaklines, apertures cut only where height and bottom are known; otherwise the view is labeled "partial" listing missing inputs. Rendered with a Compose software projection (no separate model copy). | 3D | ENG | Unit tests on mesh; UI test | — |
| C-16 | §8, F-45, D-14 | Setup arrangements | BRIEF+ENG | Arrangements: Stereo (default offered for Mixing and Hi-Fi), Mono, LCR, 5.1, 7.1 (angles from ITU-R BS.775/BS.2051), Talker+mic (narration, voice acting, ASMR), Podcast N talker/mic pairs, Instrument+mic, Custom roles (Other, Streaming). Sources vs receivers explicit. Heights optional (unknown blocks height-dependent paths only). | Setup | ENG | Unit tests | — |
| C-17 | §9, 08 §4 | Placement optimisation contract | ENG | Variables: unlocked rig anchor (listener or microphone) position on a 0.10 m grid inside the polygon (and outside keep-out zones), facing bearing from the set of wall-normal directions, playback radius 0.8–3.5 m (0.1 m steps) / recording mic distance as declared. Feasible: every item strictly inside polygon ≥ 0.05 m from walls, plan paths unobstructed. Objectives (no weights, no invented targets): (1) maximise earliest first-order wall/ceiling reflection delay after direct sound; (2) minimise left/right reflection-delay asymmetry for playback; (3) for locked speakers, minimise deviation from the layout angles. Output: Pareto-non-dominated candidates ranked by (1), each with reasons and before/after metrics versus the declared setup. Applying = one undoable edit. | Placement | ENG | Unit tests vs hand-computed cases | — |
| C-18 | §9, F-47 | Modal method | BRIEF | Rectangular rigid-wall box only: 4 vertices, all interior angles 90° ± 0.01°, flat known ceiling, no ceiling details. Axial/tangential/oblique modes ≤ 300 Hz (ENG display limit). Openings not modelled — disclosed limitation. Everything else: "modal method unavailable for this room model". | Analysis | ENG | Unit tests vs analytic | — |
| C-19 | §9, F-48 | Reflection & SBIR | BRIEF+ENG | Image-source first order against each planar wall rectangle, floor and planar ceiling face. Eligibility: reflection point inside the bounded face; not inside an opening whose vertical extent is known to contain it (unknown vertical extent → path state "aperture-uncertain", excluded); plan segments stay inside polygon (occlusion). c = 343 m/s (dry air, ~20 °C; ENG documented assumption). Outputs path points, lengths, delays, delay after direct. SBIR: per source & boundary, distance to boundary and first-null frequency c/(2Δ) from the reflected-minus-direct path difference to each receiver, assuming rigid boundary and no phase/directivity effects; no dip depth or severity. | Analysis | ENG | Unit tests vs hand-computed | — |
| C-20 | §10, F-50–F-52 | Treatment recommendations | BRIEF+ENG | Order: free placement change → remaining early reflection points as geometric treatment locations → optional catalog footprint fit. Without B-02 data no quantitative benefit/quantity claim is shown ("benefit not quantified"). Modes: Buy nothing (default), Item-count limit, Full; monetary budget shows "unavailable: no configured prices (B-03)". Every constraint change recomputes from current inputs. | Recommendations | ENG | Unit tests incl. buy-nothing fixture | — |
| C-21 | §3.1, F-05–F-14 | Video capture & observation provider | REQ+EMP | CameraX `Recorder` without `withAudioEnabled()`; file in app-private `filesDir/media/`; 60 s limit enforced (server route). **Real on-device observation provider (tracking/segmentation) is not implemented in this pass**: no component with verified license/accuracy has been integrated, and the app does not present a stub as a scanner — capture records evidence clips and then routes to editor tracing. Status PARTIAL/BLOCKED until a provider is selected and validated (EMP). | Capture | ENG | Code + UI tests; device tests owed | Manual/import paths |
| C-22 | §3.1, B-07, F-16 | Server-assisted AI | CFG | Client contract implemented (request: room ID, generation, consent record, ordered frame refs; response: structured candidate walls/openings with unknowns). **Missing input:** service URL, auth flow, backend credentials, consent text, retention, cost limits. Live route disabled (configuration unavailable state). | Capture | Owner | Contract tests with mock JSON only | All local |
| C-23 | §3.2, F-15 | Import | REQ+ENG | Image (PNG/JPEG/WebP) via SAF picker; PDF via `PdfRenderer` with page selection. Calibration: two taps + exact known length + unit → pixel→metre similarity transform (stored). Second reference compared; disagreement > 1% (ENG display threshold) shown as scale conflict, not applied silently. Outline traced by tapping corners over the source ("assisted/manual import" label). Recalibration is an undoable edit that rescales traced geometry and invalidates results. | Import | ENG | Unit tests (transform, conflict); UI | — |
| C-24 | §11, B-04/B-05, F-54–F-58 | Services & purchases | CFG | Domain implemented: catalog schema with publication flag, order state machine (configuration unavailable → ready → checkout pending → verified paid → fulfillment requested → fulfilled / canceled / failed), idempotency keys, immutable purchased terms, request bound to room snapshot hash + revision. Provider verification interface only; **missing input:** billing provider, package data, backend, admin owner. App shows "Expert help is not configured yet" and keeps editing free. | Services | Owner | Unit tests with sandbox fake verifier | All |
| C-25 | §12, D-17 | Backup/transfer | BRIEF | `allowBackup=false`, `dataExtractionRules` excluding all domains for cloud-backup and device-transfer, legacy `fullBackupContent` exclusions. Device/manufacturer behaviour (OnePlus Clone Phone etc.) **EMP**. | Privacy | ENG | Manifest inspection; device test owed | — |
| C-26 | §12, B-01 | Logo | CFG | **Missing input:** final approved OWL Acoustics logo file. Provisional text wordmark "OWL Acoustics" + "DEV" plan glyph labeled provisional. | Branding | Owner | Visual check | All |
| C-27 | §10, 07 | Diffuser asset | CFG | Catalog geometry from `Assets/OWL_AB_Diffuser_Dimensions.json` (16.435 × 23.976 in face, 5.047 in max depth, set = A+B, 3.0 lb/ft³ EPS label). Visual silhouette in app is a hand-drawn approximation of the drawing's stepped outline for identification only — not manufacturing/profile data. Exact per-step data: **missing input** if ever needed. No acoustic coefficients. | Catalog | Owner | Data test | — |
| C-28 | §10 | Absorber/cloud/trap geometry | REQ | Catalog footprints: wedge 2"×2'×4', flat 3"×2'×4' (air gap field, default "none stated"), cloud 2'×4', corner trap 2'×1'×1' class. Confirmation state "brief-declared nominal". Visual references (LENRD-style) **not supplied** → simple charcoal glyphs. | Catalog | ENG | Data test | — |
| C-29 | §8, B-08 | Quantitative purpose targets | CFG | None supplied; none invented (no RT60/ideal scores). Optimisation uses geometric criteria in C-17 only; target-dependent results labeled unavailable. | Analysis | Owner/EMP | — | — |
| C-30 | §12, F-61–F-63, B-10 | Device/foldable/accessibility | EMP | No KVM in this container → no emulator; Robolectric JVM rendering used for interaction tests (labeled BUILD-TESTED, not RUNTIME-TESTED). OnePlus Open folded/unfolded, TalkBack, camera: owed on hardware. | Verification | Owner device | Device procedure in ACCEPTANCE.md | — |
| C-31 | §2 | Workflow states | REQ | Room stage flags derived, not stored loosely: draft → plan reviewed (valid closed outline, scale basis present, issues reviewed) → ceiling supported → setup ready → analysis current → recommendations current. Confirming the plan never requires a ceiling height. | Workflow | ENG | Unit tests | — |
| C-32 | §3.3, D-02 | Manual start | BRIEF | New room starts as 12 × 10 ft rectangle with provenance PLANNING, scale basis "planning drawing (not measured)", imperial display. Starting-shape drawer: rectangle, L, alcove, angled. | Editor | ENG | Unit + UI tests | — |
| C-33 | 02 | Question protocol | BRIEF | No unresolved material owner decision blocks the independent local build (agrees with brief 08 §6). Questions, if any arise, use the 🚩G🤷 format. | — | — | — | — |

## 4. Engineering decisions log (ENG, chronological)

- E-001 (2026-10-26) Maven Central returned HTTP 429 through the shared egress; Google's public Maven
  Central mirror is listed before `mavenCentral()` in `settings.gradle.kts`. Reversible.
- E-002 (2026-10-26) No `/dev/kvm` in the build container, so the Android emulator cannot run here;
  Robolectric is used for JVM-hosted Compose interaction tests and labeled accordingly.
- E-003 (2026-10-26) Lint suggests merging `mipmap-anydpi-v26` into `mipmap-anydpi` (minSdk 26), but AAPT then
  fails to resolve the adaptive launcher icon in this toolchain; the `-v26` folder is kept and the lint warning
  is accepted.
- E-004 (2026-10-26) Room naming/renaming is inline on the screen rather than in a modal dialog (also avoids a
  Robolectric idling problem with text fields inside dialogs). Plan view controls sit in a toolbar outside the
  canvas so they never cover geometry (I-05). Wall length labels are drawn 32 dp outside the wall (I-06).
- E-005 (2026-10-26) Startup media revalidation deletes unregistered media bytes (interrupted recordings) and marks
  registered media with missing bytes as unavailable.
- E-006 (2026-10-26) **Supersedes the D-05 default behaviour for exact wall lengths** (engineering default, reversible;
  the start corner is still anchored): typed lengths now default to *Keep corners square*, which slides the next
  wall along the edited wall's direction so every corner angle is preserved. The original "move the far corner only"
  remains available via a toggle. Reason: persona walk-through and review research (docs/BUILDER_UX_RESEARCH.md)
  showed the far-corner rule turns a rectangle into a trapezoid as soon as one real measurement is typed.
- E-007 (2026-10-26) Drag snapping engine (`domain/edit/Snap.kt`): room-axis angles in 45° steps with 4° tolerance,
  exact corner when both arms lock, ½" / 1 cm length steps for drags only, corner alignment, 14 dp screen tolerance,
  haptic tick on engagement. Typed values bypass snapping. Tuning still needs device verification.
- E-008 (2026-10-26) In feet mode, two bare numbers mean feet then inches (`11 6 1/4` = 11' 6 1/4"); metric mode
  still refuses ambiguous bare pairs. Inputs show a live interpretation before committing.
- E-009 (2026-10-26) After a typed (non-drag) edit, the plan view refits if any corner leaves the visible canvas.
- E-010 (2026-10-26) **Owner instruction:** the 2D builder must be fully usable without scrolling. Implemented with a
  non-scrolling step bar (replacing the scrolling tab strip), a fixed plan toolbar with overflow menu, a canvas that
  takes the remaining height, wrapping (not scrolling) contextual panels and a one-wall-at-a-time wall pager. Verified by
  a rendered test at 360 × 640 dp that finds no scrollable node. Research basis revised to mobile-only store reviews.
- E-011 (2026-10-27) **Owner request:** a test app to compare camera capture methods. Added `:lab` (separate app ID
  `com.owlacoustics.capturelab.dev`) with methods 1, 2 (model-free floor-line variant), 4, 5, 6 and 7 plus a
  tape-measure scorecard; method 3 paused by owner. Depth model: Depth Anything V2 Small int8 ONNX (Apache-2.0),
  downloaded at build time with checksum. arm64-v8a only. Portrait lock is intentional (tilt maths assumes upright).
- E-013 (2026-11-11) **Camera scan, lab 0.3.0 (U-07).** Replaces the 0.2.0 tracing screen.
  - **Model:** per surface, one boundary distance for each degree of direction around the user, holding automatic
    readings plus the brush's limits (Add: reaches at least here; Subtract: ends before here; either may pin an edge).
    Brush limits always win and persist, so later readings and strokes respect them. Straight walls and corner
    anchors are fitted from these and fed to the E-012 solver (scale rules unchanged).
  - **Automatic detection:** the on-device depth model already in the lab (Depth Anything V2 Small) plus gravity:
    find the depth scaling under which the lower picture is a level floor, give every pixel a height, and mark the
    floor's end as a wall only where the upright surface rises to about camera height (so beds and couches are
    skipped); the ceiling starts where the wall gives way overhead. Boundaries are then moved onto picture edges.
  - **Hidden edges:** short gaps are bridged; longer ones are borrowed from the other surface (same outline, one scale
    factor) and drawn dashed.
  - **Not built:** walking with ARCore (stand-and-turn only); door as a scale reference; dragging a corner (corners can
    be removed, the brush moves walls). **No rendered tests** for this screen (owner instruction); one JVM test covers
    the model. Automatic detection, lens selection and the brush are unverified on a phone.
  - 0.3.1 (review fixes): a hold is timed from the first touch, so finger jitter no longer stops point actions from
    opening; a drag in Wall mode is ignored instead of acting as a tap; the depth model is closed on its own thread
    after any running detection; corner anchors drawn larger.
  - 0.3.2 (after the owner's first phone recording of 0.3.1, in a cluttered room): the boundary had dozens of
    jumping corners and spiky walls, and the header sat under the status bar. Changes: a direction counts only after
    two sightings; later readings nudge the estimate instead of replacing it (running median); a ±3° median removes
    lone spikes; with "Square up corners" on (default) walls are fitted at right angles in the room's own axes, and a
    corner is added only when a jog explains enough of the scatter; the screen is padded clear of the system bars.
    JVM test: 5% scatter plus 1 in 8 wild readings still gives 4 walls within 0.1 in (simulation).
- E-012 (2026-11-10) **Camera trace module (U-01…U-05)**, built as method 8 in the Capture Lab (`lab/.../trace`, maths in
  `domain/.../trace`). Lab v0.2.0. Research and predictions: `docs/CAPTURE_TRACE_UX_RESEARCH.md`; stills from the
  rendered test: `docs/capture-trace/`.
  - **Room inputs (observations):** each corner keeps the direction it was seen in (a unit ray), the phone's heading
    at that moment and, when a tracker supplies it, the camera position. Markers keep their fraction along a line.
    Typed lengths keep the text as typed. Corrections never overwrite an observation except a dragged corner.
  - **Scale, weakest to strongest:** guessed phone height (floor line only; labelled "Scale not set") → 8 ft default
    ceiling tied to both lines (labelled "Assumes…", sizes hidden per U-04) → typed ceiling height → typed length(s).
    Floor and ceiling lines of the same wall give the wall's distance without knowing the phone height. A typed
    length fixes the scale and the ceiling height is then worked out from the lines; outside 7–10.5 ft, or more than
    4 in from a typed ceiling, it is flagged.
  - **Plan outline:** wall directions are kept, squared to the room's main axes within 10° (switchable), typed walls
    are held, and the remaining misclosure is spread over untyped walls. The mesh and boundaries stay pinned to the
    observation; only the plan card and the saved result use the adjusted outline.
  - **Assumptions shown to the user and stored in every saved result:** pivot distance (phone 12 in from the turning
    axis by default; adjustable; ignoring it shrinks a room by about twice that distance), ceiling basis, squaring,
    freehand (unsnapped) lines. Lens distortion is not modelled; if lens data is missing a 66° field of view is assumed
    and a warning is shown.
  - **Delegated feel choices (from the research):** freeze the picture while tracing (default "until Resume";
    switches: only while touching, never), loupe above the finger, search band about one thumb-pad wide, dashed line
    where no edge is found, corners placed where fitted lines cross, lowest edge at the floor and highest at the
    ceiling, three haptic events, controls in a bottom band at least 46 dp tall, no scrolling. A drag from the end
    point continues the line; touching the first point closes the loop; double-tap or the Delete bubble removes a
    point; tapping a line adds a marker; two fingers zoom a frozen picture or, on the live view, slide the lines
    sideways back onto the room (heading drift).
  - **Empirical checks still owed (device):** line stability while turning, the right pivot distance, edge snapping
    on real floors and baseboards, timing between camera and motion sensor, accuracy against a tape measure.
  - **Evidence:** 19 JVM tests on the geometry (incl. simulated 0.3° tracing noise: worst-wall error after one typed
    wall p95 2.3 in, max 4.1 in over 400 trials) and 3 Robolectric rendered tests driving the real screen with a
    simulated room and simulated finger strokes (worst wall error 0.01 in after one typed wall on ideal pictures).
    These are simulations: they show the chain is correct, not how accurate a phone will be.
  - **Not built:** Walk mode with ARCore tracking (the model and solver accept tracked camera positions and are
    unit-tested; the camera feed for it is not written); door/window heights (U-06); sending the result to the main
    app's 2D builder (the lab saves to its own scorecard); undo history across app restarts (the drawing itself is
    autosaved).
- E-014 (2026-12-06) **Method 9 uses the phone's own lens values** (camera intrinsic calibration, else focal length and
  sensor size; VGGT's guess only if the phone reports neither). Evidence: on 8 Hypersim camera paths VGGT judged the
  field of view of portrait images wrongly (up-down focal length +6.5 %, sideways -20 %), squashing rooms vertically by
  4-8 % and so making ceiling-scaled walls 4-8 % too long; with the true lens the squash was gone in 6 of 8
  (`tools/vggt_room/results/hypersim_lens_check.md`). Lab 0.4.5. Accuracy against a tape measure is still unproven.
- E-015 (2026-12-06/07) **Method 10C, VGGT builds the mesh 2 photos at a time (U-15).** A 2-photo graph at 252 × 336
  (`vggt_w8_pair.onnx`, 27.5 MB, bundled in the APK) reuses the 8-bit weights of the imported 8-photo model through
  shared external-data offsets (`tools/vggt_room/pack_shared.py`), so the owner downloads nothing new. Each new
  photo is paired with the previous one; the pairs are joined (`PairChain`: relative cameras, unit change from the
  shared photo's depth) and the closing pair (photo 8, photo 1) spreads the leftover turn, size and position error
  evenly over the 8 steps (not applied beyond 20° or 25 %). The 8-photo model can then run on the same photos.
  - **Evidence:** packed graph outputs identical to the unpacked one; 8-bit vs full precision on 2 photos: depth
    0.09 %, rotation 0.07°; joining exact on a synthetic room (8 JVM tests); Kotlin joining = Python copy on 9 real
    Hypersim runs (≤ 4.4e-16); the app's model code on a computer = Python (0 difference).
  - **Accuracy on Hypersim** (`tools/vggt_room/results/pair_eval_hypersim.md`): 3D error 10–32 % for the 2-photo
    steps vs 3–8 % for the 8-photo model where it worked (it failed on 2 paths, where the steps did better). Most
    of the error is already in single pairs; joining adds drift. The closing pair could not be tested there.
  - **Unknown:** phone speed (18.9 s per pair on this 4-core x86 computer), memory, heat, accuracy with the
    phone's 45° steps and closing pair, accuracy against a tape measure.
- E-016 (2026-12-07) **Method 10D service design (U-15, U-16).** The phone uploads each photo as it is taken (upright,
  392 × 518 like method 9, JPEG); the service runs full-precision VGGT-1B-Commercial on all photos so far (cached until
  the photos change) and answers in the lab's raw-run format, every 4th pixel for the live wire and full size at the
  end, so the wire and the room finder run on the phone with method 9's code (one measurement path for all methods).
  Re-running on all photos replaces 10C's pairs on a GPU (owner: "transitioned to wifi if it improves the live wire
  frame building"). Access key in the Authorization header; photos in memory only, deleted on request or after 30
  minutes idle; redirects not followed. Built on Starlette + uvicorn (BSD-3), not FastAPI: FastAPI 0.165 depends on the
  OpenTelemetry API package (sends nothing without an SDK, but U-14 asks for no telemetry parts). The client is a
  separate JVM module (`:vggtremote`) so the lab APK stays offline until the owner decides how 10D gets internet.
  Evidence: end-to-end on this computer's CPU (no GPU here), Python and Kotlin clients; GPU speed not measured.
- E-017 (2026-12-21) **Instant-mesh options (U-17) and a Hypersim caveat.**
  - Why every method so far needs movement: the OnePlus Open has no depth sensor (its official spec sheet lists no
    LiDAR or time-of-flight camera). A single camera measures depth only by comparing pictures taken from different
    places (ARCore, VGGT), or estimates it from one picture with a trained model (instant, scale unknown; the typed
    ceiling height gives the size, U-12). Method 8 already estimates from one picture, with Depth Anything V2 Small on
    the phone's CPU.
  - Published phone speeds (Qualcomm AI Hub model cards, QCS8550 = the IoT twin of the phone's Snapdragon 8 Gen 2;
    the chip's AI accelerator (NPU), 518 x 518): Depth Anything V2 Small 44.5 ms (float) / 27.1 ms (8-bit);
    Depth Anything 3 Small 59-66 ms. Qualcomm's figures, not measured here or on the owner's phone. The lab runs
    on the CPU through ONNX Runtime; using the NPU needs Qualcomm's runtime libraries in the APK (Qualcomm licence;
    telemetry not yet checked, U-14).
  - Licences (U-08): Depth Anything V2 Small, Depth Anything 3 Small/Base (0.08B/0.12B, many-picture pose + depth like
    VGGT), DA3Metric-Large and DA3Mono-Large (0.35B): Apache 2.0. DA3 Large/Giant: CC BY-NC 4.0. MoGe-2 weights: CC
    BY-NC-SA 4.0 since their move to Microsoft's Hugging Face page (code MIT). Niantic Spatial SDK meshing (works
    without LiDAR, network model downloaded on demand): proprietary. Apple RoomPlan: iPhone/iPad with LiDAR only.
    ARCore Depth API on the OnePlus Open: not confirmed (Google's device page is not reachable from this computer).
  - **Caveat found 2026-12-21:** the VGGT paper (arXiv 2503.11651, Training Data) lists HyperSim among VGGT's
    training sets; Meta does not publish what VGGT-1B-Commercial was trained on. The Hypersim scores in E-014, E-015
    and `tools/vggt_room/results/` may therefore flatter VGGT's absolute accuracy. Comparisons between versions of the
    same model (8-bit vs full precision, 2-photo vs 8-photo) are less affected. This should have been checked and
    reported when the scores were first given. Depth Anything V2 and 3 also list Hypersim in their training data, so a
    fair desk test needs other data; the owner's tape-measured room remains the accuracy check (U-12).
- E-018 (2026-12-22) **Two 2D-builder prototypes (U-20).** Web pages, not part of the app: A "Draw your room" (draw
  around the walls from above) and B "Face each wall" (one wall at a time, from inside, with a tape measure). Findings,
  requirements, comparison, test results and limits: `docs/BUILDER_2D_FA_JM.md`. Source and tests: `docs/builder-dds/`.
  - Shared rules (`src/core.js`), written for this and not taken from the app: every size is a sum of wall positions; the
    sizes that are set decide which others are known; the rest are guesses and shown as guesses. Checked with 20,187
    random rooms on 2026-12-22: no true size refused, no wrong room, nothing shown as certain that was not.
  - Tested by programs in a phone-sized browser. Not tested: a phone, a person, TalkBack. The 2-minute goal is unproven.
  - They differ from the older builder rules in five points (listed in the document); each needs the owner's yes before
    the app changes.
- E-019 (2026-12-23) **Designs C and D and the test page (U-21, U-22).** Web pages, not part of the app. Comparison, checks,
  faults and limits: `docs/BUILDER_2D_FA_JM.md` sections 5 to 8. Source and tests: `docs/builder-dds/`.
  - Evidence: programs with real touch events in a phone-sized browser. Journeys passed: A 32, B 40, C 43, D 46; test page
    14 tests and 13 things that go wrong. No phone and no person yet.
  - Four faults found in A (3) and B (1) after the owner had the pages; repaired in the live pages the same day. The most
    serious: in A a drawn nook could vanish on the unfolded screen.
  - Results are stored in the test page's own database. Its rule lets only the page's owner read or write. No names are
    asked for. If the owner shares the page, other people can't save results until that rule is changed.
  - The test page needs the internet because it is a web page. This says nothing about the app (U-14, U-16 unchanged).
- E-020 (2026-12-25) **Method 11 · Live shape (U-31).** Phone side: ARCore session with depth on (AUTOMATIC);
  per frame, while the worker is free, the CPU picture, ARCore's raw depth and confidence, its feature points, the
  camera pose and the lowest large upward plane (floor) are copied; on one worker thread the picture is turned
  upright, Depth Anything V2 Small runs on the CPU (252 × 336), and `domain/livescan` does the rest.
  - **Depth fit (`DepthFit`):** 1/z = a·d + b (+ a tilt across the picture when ARCore depth covers all four quarters),
    found by RANSAC on ARCore depth, feature points and, when the floor height is known, floor pixels in the lower
    picture; so the AI depth covers blank walls where ARCore has none.
  - **Shape (`LiveShape`):** points and surface directions every 3 pixels; level surfaces vote for floor and ceiling
    height; upright surfaces vote into 5 cm plan cells (25 cm height slabs). Walls: facing-direction peaks give a
    first guess, then each wall's angle is set from its points' positions (the angle where they stack most sharply,
    because facing directions from noisy depth lean toward the camera), squared to the main wall only within 3°
    (switch); only 1 m above the floor to just under the ceiling counts, so furniture up to about 1 m is ignored;
    gaps up to 1.2 m in one wall line are bridged (doorways). The nearest wall in each 1° direction from the middle
    of the phone's path gives the order; neighbouring walls meet at corners; closed when every direction has a wall.
  - **Screen:** panel A look: floor cyan, walls lime, ceiling yellow, translucent with a one-foot grid, white square
    corners, no sizes; Hold shape / 3D / Save at the bottom; 3D preview pauses capture; Restart asks first; test
    switches for depth source (ARCore + AI, AI + floor, ARCore only) and squaring.
  - **Evidence (simulation, JVM):** 15 shape tests on ray-cast rooms with a simulated AI depth (unknown scale and
    shift, 4 % slow bend, 1 % noise) and simulated ARCore depth (textured surfaces only, 2 % noise, holes):
    rectangle, two blank walls, L-shape, 45° cut corner, a wall 5° off square, furniture, 3° tracking drift with 5 %
    ARCore noise, 6 random rooms each of rectangle and L; all closed with the right corner count, corners within
    8 cm, angles within 0.3° (the 5° wall kept). ARCore depth alone could not close a room with two blank walls
    (199 of 360 directions), which is why the AI depth is joined in. At an 8 % bend the AI-only mode was still
    the right shape but 16 cm off. Phone-sized frame on this computer: 12 ms shape update + 8 ms room read; the
    AI model's phone time is not measured. 12 rendered screen tests (Robolectric) and 3 tests of the frame-to-grid
    mapping. Emulator walk (GitHub Actions, Android 14 x86_64 with Google's emulator ARCore 1.58): method 11 opens,
    every button and dialog works, 300 random taps cause no crash. ARCore itself does not start there: its log says
    the x86 ARCore library cannot be loaded into the lab's ARM code ("failed to load symbols"), which is a property of
    the Intel emulator, not of the phone. Faults the walk and the screen tests found and fixed: Restart and Close
    were pushed off a 320 dp wide header; the depth switch only reacted to its small circle, not its label; leaving
    lost an unsaved shape without asking.
  - **Not verified:** anything on a phone: real ARCore depth on the OnePlus Open (Google's device list says it
    supports the Depth API), the real AI model's errors on real rooms, speed, heat, how it looks while turning.
    Limits known now: a wall shorter than 0.6 m that is only weakly seen is dropped; furniture taller than 1 m standing
    against a wall can be taken for the wall; a room with an open side (no wall in some direction) does not close.
  - **CI build:** `-Powl.labIdSuffix=.live` gives `com.owlacoustics.capturelab.dev.live` ("OWL Lab Live"), which
    installs beside the lab already on the phone (and keeps its imported VGGT model) instead of failing over a
    different signing key. These builds sign with the committed `lab/ci-debug.keystore` (debug key, Android's public
    default password), so each new CI build installs over the last.
- E-021 (2026-12-26) **Method 11 while walking, from the first phone test.** Owner's report: it worked, but the
  grid drifted off the walls while walking; walking has to stay ("my bed is in the middle of the room, I can't just
  stand in the middle and turn"). Two videos of the room (seated on the bed turning; walking round) and the owner's
  note (walls 8.1 ft to the ceiling, the ceiling steps up twice) were used to build simulated tests of that room.
  - **Drift:** cause judged from the report (no log yet): ARCore corrects its map as you walk, method 11 kept every
    wall where it was first seen. Now an upright ARCore anchor is made every 0.6 m of walking (at most 48); what each
    frame sees is kept relative to its anchor and moved with it whenever ARCore moves the anchor.
  - **Outline from every place you stood:** the floor seen from each place the phone has been (24 places at most,
    40 cm apart), bounded by the nearest wall facing it in each 1° direction, is joined on a 6 cm grid; its edge is
    followed round and each stretch given to the wall it lies on; corners are where neighbouring walls cross, so the
    grid does not limit their accuracy. Replaces the single sweep from the middle of the path.
  - **Bad frames skipped:** AI depth that agrees with under 35 % of ARCore's samples; a fit with fewer than 40
    agreeing samples all at about one distance (under 1.35× apart) when ARCore gives under 20 (a strip of floor in
    front of a plain wall, close up); depth past 1.6× the farthest agreeing sample is not used.
  - **From the videos:** plain painted walls, a TV standing out from one wall to about 1.65 m, the floor mostly
    hidden from the bed. A wall must be seen above 1.75 m (or 0.5 m under the ceiling), with at least 8 % of its
    weight there; a wall-facing surface just in front of another with much less height seen is furniture; a weak
    slanted line next to a much stronger wall is a smear of it; the wall's offset is now searched only near its own
    peak (a TV 25 cm in front had been taken for the wall).
  - **Stepped ceiling:** ceiling heights are found as levels; the walls meet the level seen farthest out from the
    middle (not the strongest, not the lowest: a fan hangs lower in the middle), and the levels above it are listed.
    Where each higher level sits in the plan is not found yet, so the ceiling is still drawn flat at the walls' top.
  - **Share log** (Test switches): one text line per frame (position, anchor, depth fit, shape), kept in the app's
    own folder (newest 10), shared only when the owner presses it. No pictures. **Home title** kept clear of the
    status bar (seen in the owner's screenshot; Android 15 draws apps edge to edge); the CI emulator moved to
    Android 15 with a check for it.
  - **Evidence (simulation, JVM, 23 shape tests, 180 domain tests pass):** walking round a bed: corners within 1 cm;
    walking into both arms of an L: 1 cm; ARCore drifting 8° and 30 cm over the walk: shape error 0.5 cm with
    anchors, 13 to 16 cm without; owner's room seated on the bed, walking round, and with the stepped ceiling and a
    fan, each with 8 different noise seeds: all 24 closed with 4 corners, corners within 11 cm (seated, seed 0)
    and 4 cm otherwise; wall height 2.46 to 2.49 m for the true 2.47 m; the two steps found in 7 of 8 runs.
    Phone-sized frame on this computer: about 11 ms shape update + 7 ms room read.
  - **Not verified:** all of it on the phone: real ARCore anchor corrections, the real AI depth on plain walls,
    whether 0.6 m anchor spacing is right, how the outline behaves in the owner's actual room.

- E-022 (2026-12-27) **Methods 12–14: floor trace, ceiling trace, 3D box (U-46).** Branch `claude/project-thread-nwyxg4`
  off 0.5.4 (`claude/project-thread-6iqfdc`). Domain code `domain/.../simplecapture` (plain Kotlin, tested on the JVM);
  phone side `lab/.../simple` (ARCore session without depth; camera permission only, U-14 check unchanged).
  - **Trace (12, 13):** the ray through the screen's middle meets the level plane of the floor (ARCore's floor) or
    the ceiling (floor + wall height). Points 2 cm apart are kept per wall; Done ends a wall. Each wall is the line
    most of its points agree with (lines through pairs of 24 spread points, 4 cm agreement, then a least-squares
    refit), so a stretch traced along a dresser front or bed edge is ignored while it is under half the wall.
    Corners are where neighbouring wall lines cross, so no corner has to be seen or aimed at; nearly parallel
    neighbours (under 12°) become a step with two corners; walls within 6° of square with the longest wall are
    squared (switch). The trace may start anywhere along a wall; after 2 finished walls, coming within 30 cm of the
    first point closes the room by itself ("Close room" closes it early with 3+ walls). Undo reopens, drops the
    wall being traced, or drops the last wall.
  - **Pins stay put while walking:** each wall's points are stored relative to an upright ARCore anchor made where
    that wall began, so ARCore's map corrections move them with the room. Simulated: a 12 cm / 2° map jump mid-trace
    leaves wall lengths within 3 cm with anchors and over 5 cm off without.
  - **Sticky targeting (Off / Normal / Strong):** each frame the camera's grey picture is searched across the wall
    being traced (up and down before there is one) for the strongest brightness edge within 3.5 % (Normal) or 9 %
    (Strong) of the picture's short side, weakest counted edge 9 / 5 grey levels a pixel, nearer edges preferred;
    the dot's ray goes through that edge instead of the middle. Shown on screen as a pink ring joined to the dot.
    It works per point, before Done, which is where it helps; Done's corner comes from the crossing walls anyway.
  - **Hidden corners (owner: "test them all"):** ghost corner = where the wall being traced will meet the last one
    (and, from wall 3, the first one), drawn as a dashed pink ring with its upright corner line; live 3D = the walls
    drawn floor to wall height with a 1 ft grid as they are traced. Four options: both (default), ghost only, live 3D
    only, off.
  - **Ceiling trace and height:** plan size scales with the wall height used: simulated, 1 inch too high grows the
    room ≈ 2.6 % with the phone at 1.5 m. So the height can be typed, measured (aim at a wall's floor line, Mark
    floor, tilt straight up the same wall, Mark ceiling: the upper ray's height over the marked spot), or taken from
    ARCore's ceiling plane when it finds one. Floor trace and the box use the height only for the walls' top.
  - **3D box (14):** dropped at the dot square to the view, 2.4 × 2.4 m (7' 10.5"); each side moves alone (the opposite side
    stays), by dragging its handle (finger ray to the floor) or Side here (the side the dot is beyond or inside
    moves to the dot); two-finger twist or Turn ±1° turns it; Undo keeps 200 steps; smallest side 30 cm.
  - **Stepped ceiling (owner's room):** none of the three captures the steps. All three build walls to the height
    where the walls meet the lowest ceiling level (8' 1.2"); the raised trays above it are not in the result.
  - **Home screen scrolls** (13 method rows no longer fit). Results show the wall height.
  - **Not tested:** anything with ARCore tracking, the real camera picture for sticky targeting, how steady the dot
    is in a hand, the owner's room. Tests are simulated rooms (domain) and JVM-drawn screens (Robolectric).