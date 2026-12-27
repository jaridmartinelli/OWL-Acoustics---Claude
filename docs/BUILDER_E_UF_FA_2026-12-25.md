# Design E: UF, FA and the JM test plan (2026-12-25)

Owner's request (2026-12-25 13:00 and 13:24 Chicago time, verbatim in the thread): UF research, then FA, then JM on that FA,
with three simulated people (church, small guitar bedroom, apartment owner), a list of required items, every snapping and
magnet setting timed, versions with features taken away and controls moved, transparency where it helps, and tested
improvements. Owner, 15:06: "Fa is a requirement to Jm and [JM] is the entire instructions on how to run the fucking task!"

**Process slip (logged):** the first persona round (U-29 report, earlier today) ran tests before UF, FA and JM were done and
reported only part of the request. Cause: the request's items were not turned into a checklist before work started.
Prevention: this file lists every item of the request with an acceptance check (section 5), and the JM report checks each off.

**Repeat slip (logged, 🚩G🔧):** a `//` comment typed into the middle of a one-line statement swallowed the code after it, for the
third time today. First it blanked the page (caught by the script parse check added then). Twice it was caught by that check before
commit. Once (commit 0f6a798) it was valid code and switched off every persona build, so two CI runs reported the personas as
passing with no build run; no result from those runs was given to the owner. Prevention, both in place and verified against the bad
commit: `test/lint-comments.cjs` in CI fails on any line comment followed by code, and the persona run fails unless every build ran.

## 1. UF: what users say (sources read 2026-12-25 unless dated otherwise)

Segment: phone and tablet floor-plan apps (iOS unless noted). Most reviews do not name the device. No Reddit (not reachable
from here). Acoustics apps with drawn rooms have almost no reviews yet, so that segment is thin.

| Group | Finding | Evidence (date) | Confidence |
|---|---|---|---|
| PRESERVE | Type exact sizes, don't only stretch | Planit2d reviews "a way to set the size ... by typing in the dimensions" (2024-04-19; another undated); magicplan "manually change the dimensions easily" (justuseapp, undated) | High, repeated |
| PRESERVE | An uncluttered screen | magicplan: "a display that's not packed with every option all the time" (undated) | Medium |
| PRESERVE | Undo | Planit2d: undo "VERY helpful" because small objects are hard to select at some zoom levels (2024-09-28); undo asked for (2021-05-20) | High |
| PRESERVE | Easy unit switching | magicplan (undated) | Low |
| IMPROVE | Small adjustments throw walls off | Planit2d: "A slight adjustment makes walls go wonky" (2024-04-19) | Medium |
| IMPROVE | Snapping that blocks the size you want | Planit2d: snap "should be capable of being disabled" (2024-09-28); pascalorg editor #242 (2026-04-15) | High |
| IMPROVE | Large buildings on a phone screen | DrawPlan (Android): "difficult to graph a large structure on a standard phone screen", wants to zoom out further (2022-08-10) | Medium |
| IMPROVE | Irregular walls and angles | Rooms: "irregular walls were hard to work with" (2023-05-13); RoomScan: unusual angles; magicplan: rooms come out not square and need correcting (undated) | Medium |
| IMPROVE | Learning the controls | Rooms: controls hard to learn at first (2022-07-06); RoomSketcher: tablet took getting used to (2023-03-22); magicplan: "interface is random and frustrating" (undated) | Medium |
| ADD | Move a whole room | RoomSketcher (2023-02-26) | Low |
| ADD | Steps, sunken floors, porches | RoomSketcher: "better interface to make sunken living rooms and porches with steps" (2023-02-26) | Low |
| ADD | Ceiling measured, not only floor | magicplan: "it can only start at the floor" (undated); Floor Plan Creator: ceiling height not reported (earlier research) | Medium |
| ADD | Fractions of an inch | Lucid community: floor plans can't do 1/8″ (2026-09) | Medium |
| AVOID | Losing work or a jumbled room on reopening | Rooms: "a new jumble upon opening again" (2023-05-13); Capterra magicplan: lost drawings (2023-06-30) | Medium |
| AVOID | Costs that appear mid-task | RoomSketcher render charges (2022-03-05); Rooms save behind payment (2022-07-06) | Medium |
| AVOID | Scans that can't be corrected | magicplan: "can't edit the placement of the walls" after LiDAR (undated) | Medium |
| INVESTIGATE | Do people find full screen (swipe the buttons down) without being told? | no source | Open |
| INVESTIGATE | Acoustic users: which room details they need (ceiling slope, floor material) | REW Room Sim users enter a rectangle plus absorption (stereonet, 2020-06-01, 2020-07-29); Studio Acoustic Planner: scan or "type the room size or draw" (2026) | Low |

Sources: [Capterra magicplan](https://www.capterra.com/p/210335/magicplan/reviews/),
[justuseapp magicplan](https://justuseapp.com/en/app/427424432/magicplan/reviews),
[RoomSketcher App Store](https://apps.apple.com/us/app/roomsketcher/id1082324789),
[DrawPlan Google Play](https://play.google.com/store/apps/details?id=net.drawplan),
[Rooms App Store](https://apps.apple.com/us/app/rooms-create-room-layouts-with-ease/id948103171),
[Planit2d App Store](https://apps.apple.com/us/app/id615328054),
[REW Room Sim thread](https://www.stereonet.com/forums/topic/310740-rew-room-sim/),
[Studio Acoustic Planner](https://apps.apple.com/app/id6789025443), plus `docs/BUILDER_UX_RESEARCH.md` and section 2 of
`docs/BUILDER_2D_FA_JM.md`.

## 1b. UF, round 2: competitors (read 2026-12-25)

Owner, 15:28: "You NEED to research competitors before you even know what to run", and 15:30: "remember to be looking for mobile
phone feedback for 2d builders". Hands-on: not done. The project's own browser was locked by another session's takeover for the
whole round (three refusals), and Reddit is blocked in it; the owner's Chrome was allowed but has not connected. Once the browser was free (15:34), one hands-on try: the Sweet Home 3D online demo (no account) at 500 px wide
loaded an empty grid with its catalog and toolbar blank, and the plan took about a third of the screen; at 1100 px the toolbar still
did not appear, so nothing could be drawn. Floorplanner, RoomSketcher and Planner 5D need an account for their editors, and making
one is the owner's to do, so they were not tried. The rest of this round is from the makers' help pages and store reviews. **Reddit: not read** (blocked here; waiting on the owner's Chrome).

| App (platform) | Typing a size | Snapping | Angles | Doors, windows | 3D edits | Units, fractions | Source |
|---|---|---|---|---|---|---|---|
| magicplan (phone, tablet) | Tap the wall's number, set it on a scroll wheel or from a laser, Apply; a typed size locks itself | not documented | not documented | from an object library; exact size in a sheet swiped up from the bottom on a phone | elevation view for cabinets | units switch in the size pop-up | [help: dimensions](https://help.magicplan.app/change-dimensions-of-your-floor-plan), [lock](https://help.magicplan.app/how-to-lock-and-unlock-dimensions), [editor FAQ](https://help.magicplan.app/magicplan-floor-plan-editor-faq) |
| RoomSketcher (web, tablet) | Click a wall end, type in boxes; inside or outside edge | not documented | a wall at a non-90° angle cannot have its length changed | a Windows mode | Live 3D beside the plan (computer) | inches or mm | [first steps](https://help.roomsketcher.com/hc/en-us/articles/360000202509), [tips](https://www.roomsketcher.com/blog/roomsketcher-drawing-tips-tricks/) |
| Floorplanner (web) | Type a length while drawing and press Enter; click a dimension, arrows choose which wall moves | snaps to items; hold S to switch it off for one move | drag a corner | pick from a list, drag onto a wall, width and height in a side bar | rotate, cut section; a raised surface with an elevation for height changes | m or ft; no fractions mentioned | [manual 2018](https://cdn.floorplanner.com/static/brochures/Floorplanner+editor+manual+version+050718.pdf) |
| Floor Plan Creator (Android phone) | A button at the top shows the picked wall's length; type it; lock length and position | lines snap to walls; snap distance in settings | add a corner, move it | not in FAQ | floors shown together | m or ft results | [FAQ](https://floorplancreator.net/help/faq) |
| Houzz Pro planner | Type while drawing; click a measurement, arrows set direction; measured on the centre line | tracking lines parallel and perpendicular to other walls | drag a corner; walls stay connected | not on that page | not on that page | not on that page | [help](https://www.houzz.com/pro-help/r/how-to-create-accurate-wall-lengths-angles-and-connections) |
| Live Home 3D (iPhone, iPad) | Exact length in the Inspector | aligns with objects, horizontal or vertical | drag a wall end | openings edited in elevation view (Pro) | select a wall in 3D to open its elevation | not on that page | [help](https://www.livehome3d.com/support/help/ios/en/working-with-objects-walls) |
| Sweet Home 3D (desktop, web) | Enter, then type x, y, length, angle, Tab between them | "magnetism": walls turn in 15° steps; switch it off for any angle | 15° steps with magnetism, typed otherwise | catalog | 3D view | metric or imperial | [forum 2017](https://www.sweethome3d.com/support/forum/printthread_thread,7829_printall,yes) |
| Planoplan (web) | not on that page | snap lines to edges, points and midpoints; hold Ctrl to switch off; U toggles | Shift gives 45° | not on that page | not on that page | not on that page | [help](https://planoplan.com/en/help-center/documentation/project-creation/snapline) |
| SmartDraw (web, desktop) | coordinates | not on that page | not on that page | an alcove from any point of a wall | none | 1/16″ by default, down to 1/64″ | [what's new](https://smartdraw.com/whats-new/more-precise-floor-plans.htm) |
| Planner 5D (phone, tablet, web) | inner or outer wall size, web only | not on that page | not on that page | catalog | 3D | metric or imperial | [blog](https://planner5d.com/blog/how-to-make-blueprints-more-accurate/) |
| REW Room Sim (desktop, acoustics) | sizes typed with their unit: "2.5m", "8ft 2in", "98in"; no unit means the chosen one | none | rectangle only | none; only "room is sealed" | none | metric or imperial | [REW help](https://www.roomeqwizard.com/help/help_en-GB/html/modalsim.html); author on irregular rooms: measure instead ([2021-01-29](https://www.avnirvana.com/threads/slightly-irregular-room-what-to-enter-into-rew-room-sim.8125/)) |
| Studio Acoustic Planner (iPhone, acoustics) | scan, or type the room size, or draw | not stated | not stated | add doors and windows | none | not stated | [App Store](https://apps.apple.com/app/id6789025443) |

More phone-first builders (read 2026-12-25):

| App (platform) | What it does that matters here | Source |
|---|---|---|
| RoomPlot (iPhone) | "Type a position, width, or height, or drag and read the live value"; 45° guides and snapping; edit in 2D "or directly in 3D"; undo in both; switch m or ft-in any time | [roomplot.com](https://roomplot.com/) |
| RoughPlan (iPhone) | traces corners by tapping, with a "magnifying glass" so the finger does not hide the corner | [App Store](https://apps.apple.com/us/app/roughplan/id6756972842) |
| CamToPlan PRO (iPhone) | dots on line ends, undo, "auto-square", inch fractions | [App Store](https://apps.apple.com/us/app/id1300697619) |
| 4Plan (iPhone, Mac) | snapping toggle in settings; a 2023 review wishes to "edit by typing a measurement"; a 2024 Mac review found the unit setting only through Help | [App Store](https://apps.apple.com/us/app/4plan-designer/id1570446253) |
| Chief Architect Room Planner (phone, tablet) | sizes by dragging handles or "direct entry through the keypad"; sizes from a Bluetooth laser; doors and windows dragged in from libraries (article 2015-10-13) | [Pro Remodeler](https://www.proremodeler.com/business/sales/article/55187051/enhanced-reality-a-closer-look-at-chief-architect-room-planner) |
| Home Design 3D (iPhone, iPad) | "Manually enter the exact size of your walls" added in v5.2; reviews shown say nothing on drawing | [App Store](https://apps.apple.com/ca/app/home-design-3d/id463768717) |

**What phone builders share:** a typed size reached from the wall itself (magicplan, Floor Plan Creator, RoomPlot, Chief); a live
number while dragging; 45° and horizontal or vertical guides; doors and windows from a list or library, dragged onto a wall
(Floorplanner, Chief, Planner 5D); typed sizes that lock (magicplan, Floor Plan Creator); a way to switch snapping off (4Plan,
Planoplan, Floorplanner, Sweet Home 3D). **What none of them document:** full screen while editing, fractions finer than 1/16″ on a
phone, angles typed on a phone, raised or sunken floor areas edited in 3D on a phone.

## 1c. Phone feedback on 2D builders (weighted first; tablet and desktop marked)

| Finding | Evidence (platform, date) | Weight |
|---|---|---|
| Dragging a corner scrolls the screen instead of moving it; "Doesn't work on mobile: stick to their desktop version" | Planner 5D, Android, 2025-10-18 | Phone, strong |
| "Positioning things takes forever, it's very clunky" | Planner 5D, Android, 2025-10-18 | Phone |
| A short wall is "too short to show its length"; doors lock onto walls and can't go on short walls | Planner 5D, iOS (device not stated), 2021-11-06, 2021-06-19 | Phone or tablet |
| Rotate a whole room in 90° steps; copy a room | Planner 5D, iOS, 2022-10-09 | Phone or tablet |
| Big buildings are hard on a phone screen; zoom out further; finer grid when zoomed in | DrawPlan, Android, 2022-08-10 | Phone |
| Typed inches rounded to the next foot ("152 inches shows as 13 feet"); lines don't link; no autosave | Floor Plan App, iPhone listing, 2021-06-24, 2022-01-22 | Phone |
| Wants to type sizes or drag points, not only measure with the camera | Floor Plan App, iPhone listing, 2019-07-07, 2020-06-13 | Phone |
| Can't find how to add doors and windows | RoomScan Pro, iPhone and iPad, 2022-01-09 | Phone |
| "Draw Room Manually" still starts a scan | RoomScan Pro, iPhone and iPad, 2023-03-28 | Phone |
| Can't edit some points; editing "horrendous" | Moasure, device not stated, 2022-08-18, 2025-09-19 | Unknown |
| Small things are hard to pick at some zoom levels, so undo matters; snapping must be switchable; slight moves make walls "wonky"; type sizes | Planit2d, iPhone and iPad (one review on an 11″ iPad), 2024-04-19, 2024-09-28 | Mixed; the snapping remark is from a tablet |
| Irregular walls hard; controls hard to learn; a jumble on reopening | Rooms, iPhone listing, 2023-05-13, 2022-07-06 | Phone |
| Android tablet poorly adapted | magicplan (Capterra), Android tablet, 2023-02-16 | Tablet only |
| Tablet took getting used to versus a mouse | RoomSketcher, tablet, 2023-03-22 | Tablet only |

## 2. FA step 1: goal, platform, constraints, success

- **Goal (owner):** "make the builder as simple as possible and easy to use while still allowing full screen view at any point".
  For acoustics the room must be exact: lengths to 1/16″, angles, ceiling height, doors and windows.
- **Platform:** design E web page on a phone in portrait (360 to 430 px wide); wide screens put the buttons at the side.
  The Android builder is not part of this (U-20).
- **Approved constraints:** keys always in the same place (U-24, U-25); tap to edit (U-29); the drawing gets the freed space
  (U-30); sizes to 1/16″; corner dots (U-28). Pending: 100 ft limit, consult contact.
- **Success, measurable:** each of the three builds finishes with every required item; touches and modelled time per build;
  no dead end or lost work in the mistake tests; share of the screen given to the drawing; every control within thumb reach.

## 3. FA step 2: features against needs

| Feature | Need it serves | Finding | Recommendation | Impact |
|---|---|---|---|---|
| Typing on the line, tape, sixteenths | Exact sizes | Fastest for 3 of 4 sizes | Keep | none |
| Auto move to the next size after typing | Fewer taps when typing all sizes | The next tap on the drawing only closes the keys (wasted tap) | Simplify: a tap on the drawing while the keys are untouched closes them and does what the tap meant | 1 tap saved each time; reversible |
| Corner dots, wall drag | Rough shape fast | Corrections under 8 px never start a drag | Simplify: once a wall or corner is picked, a drag starts at 3 px | Small corrections possible; risk of accidental moves (undo covers it) |
| Fine moving (hold still) | Exact drags | Reached every size | Keep | none |
| Magnets firm/soft/off × steps 1/2″, 1″, 1/8″ (6 settings) | Clean sizes when dragging | Missed 3 of 4 sizes; typing or fine moving faster | Simplify to two: on (firm, 1/2″) and off. 🚩 choice 2 | Fewer settings to learn |
| Side control (stick, tuner), test | Fine moves | Fine moving does the same in the drawing; the strip takes 84 px of drawing | Remove after the owner tries it. 🚩 choice 3 | More drawing |
| Shape pieces (corner, slant, nook), carry | Cubby, stepped walls, angled corners | All required items built | Keep | none |
| Angle typing, clash offer | 60°, 61°, 63°/27° | Built in every layout | Keep | none |
| 3D: small model, large, face a wall | Check, edit walls and ceiling | Walls and ceiling editable; floor only shown or hidden | Add floor editing; what it means is 🚩 choice 1 | Needed for the owner's "edit floors" |
| Drawing only (swipe the buttons down) | Full screen any time | Works with a wall picked; discoverability unknown | Keep; JM newcomer check | none |
| Floors (More) | Balcony, second unit | Works | Keep | none |
| Undo, redo | Recovery | 22 steps undone and redone | Keep | none |
| Snap tab | Settings for drags | One more group in the dock | Combine into Settings if choice 2 leaves two states | One fewer group |
| Transparency | Clarity, full view | Nothing covers the drawing now | Test as a version in JM: see-through dock over a full-height drawing | Unknown until tested |

## 4. FA step 4: flows, entry to exit

| Flow | Entry | Controls in order | Default | Output and state | Feedback | Persistence | Recovery |
|---|---|---|---|---|---|---|---|
| Start | Open the page | Shape group: square, L, U, T, Draw | Last room, or square 15 × 12 ft | Room on screen | Sizes still to type shown in colour | Saved on every change | Undo brings the old room back |
| Type a size | Tap its number, or tap a wall twice | Keys, tape, OK | Current length | Length set, others kept | Number turns plain; next size opens | Saved | Undo; × closes without change |
| Move | Drag a wall or a corner dot | Finger; hold still for fine | Firm magnets, 1/2″ steps | New length | Live number, guides | Saved on lift | Undo |
| Angle | Tap a corner twice | Keys | Current angle | Angle set | Clash offer if typed sizes block it | Saved | Keep or undo |
| Cubby, step, slant | Shape group: carry Corner, Nook or Slant onto a wall or corner | Drag the piece | Sized to the room | New walls | Piece follows the finger | Saved | Undo |
| Door, window | Add group: tap or carry | Turn, Copy, Delete | Middle of the longest free wall | Opening | Gaps shown | Saved | Undo |
| 3D | View group: small model, large, Face a wall | Turn, swipe, tap a number | Plan | Walls, ceiling typed in 3D | Numbers on the faced wall | Saved | Back to plan |
| Full screen | Swipe the buttons down | Swipe up or the arrow to bring them back | Buttons shown | Drawing only | Buttons slide away | Kept until brought back | Swipe up |
| Floors | More group: Floors | New floor, switch | One floor | Second floor | Name shown top left | Saved | Delete floor |
| Share, export | More group | Copy | none | Text or file | "Copied" | none | none |
| Mistakes | Any | Undo, redo, ×, Escape | none | Back to before | Hint says why a size was refused | Saved | Undo |

## 5. FA step 5: every requirement with its flow and acceptance check (the JM test plan)

| # | Requirement (owner) | Flow | Observable acceptance check | Status before JM |
|---|---|---|---|---|
| 1 | UF research | none | Section 1, sources and dates | Done |
| 2 | FA | none | Sections 2 to 5 | Done, choices pending |
| 3 | JM on the FA | all | Report by the seven JM steps | Not run yet in this order |
| 4 | Three people: church, guitar bedroom, apartment | all | Each build finishes in the page | Earlier round passed; rerun under JM |
| 5 | Full test of features and settings | all | Every control in section 3 used at least once | Earlier round partial |
| 6 | Cubby wall | Cubby | 8 walls, 24″ deep | Passed earlier |
| 7 | Stepped walls | Cubby, step | 2 corners carried, pulled into a step | Passed earlier |
| 8 | 60° corner | Angle | Angle reads 60° | Passed earlier |
| 9 | 61° corner | Angle | 61° | Passed earlier |
| 10 | Wall over 50 ft | Type | 72 ft shown | Passed earlier |
| 11 | Ceiling over 20 ft | 3D | 24 ft | Passed earlier |
| 12 | Every fraction of an inch | Type | 1/16 to 15/16 kept and shown | Passed earlier |
| 13 | 500 cm wall | Type | 500 cm | Passed earlier |
| 14 | 135″ wall | Type | 11′ 3″ | Passed earlier |
| 15 | 63° and 27° in one corner | Slant, Angle | Wall meets neighbours at 63° and 27° | Passed earlier |
| 16 | 3D edits to walls, ceilings and floors, by all three | 3D | Each person edits a wall, the ceiling and the floor in 3D | Floor edit missing (choice 1) |
| 17 | Snapping and magnets on every setting, fastest per size | Move | Table of all settings per size | Done earlier; rerun after choice 2 |
| 18 | Simple, full screen at any time | Full screen | Full screen reachable from every state in one gesture | To test under JM |
| 19 | Transparency where it helps | Version | See-through version timed against the current one | Not done |
| 20 | Likes and dislikes | all | Notes per person | Partial |
| 21 | Changes made in real time, tested | all | Each change with a passing check | Partial |
| 22 | Different versions, variables, layouts, buttons, tools | Versions | Each version switchable on the test page and timed | Only 3 layouts so far |
| 23 | Features taken away, can a build still finish | Versions | A build per removed feature, finished or where it stopped | Not done |
| 24 | Controls moved, speed measured | Versions | Touches and time per arrangement | Not done |

## 6. Versions JM will run (all switchable in Settings > Layout (test) on the same page)

- **Tap to edit** (current) and **With buttons** (older), both hands.
- **See-through dock:** the drawing takes the whole screen; the dock floats over it, partly see-through while nothing is being typed.
- **Controls moved:** groups at the top of the dock instead of the bottom; undo and redo on the drawing's top corner.
- **Fewer tools:** no Snap group (magnets fixed on), no tray when nothing is picked (groups open it).
- **Features taken away, one at a time:** no magnets, no pieces (draw the shape instead), no 3D (ceiling typed elsewhere?), no
  typing (drag and fine moving only), no undo.
- **Small phone:** 360 × 640.


## 7. FA, round 2 (after the competitor and phone research, 2026-12-25)

**Owner decisions since round 1:** floors in 3D are raised or sunken areas (stage, riser, step) with typed heights; snapping keeps
an on/off switch and becomes smart, refined on 40 measurement cases; the side area stays, and gets a panel to drag doors, windows,
angled walls and other pieces into the drawing, with the stick and tuner kept.

**Fact checked in the code:** design E's wall lengths are the inside faces of the room (the walls are drawn outward from the room's
outline), which is what acoustics needs. Houzz measures the centre line; RoomSketcher and Planner 5D offer inside or outside.

**Feature map changes (keep, add, simplify, combine, move, remove):**

| Change | Why (evidence) | Impact | How it is tested |
|---|---|---|---|
| Add: side panel to drag pieces in | owner; Floorplanner, Chief, Planner 5D drag doors and windows from a list | Faster adding with one thumb; must fold away for full screen | Version on the test page; timed against the Add and Shape groups |
| Replace 6 magnet settings with smart snapping + on/off | owner; Sweet Home 3D's fixed 15° steps frustrate; Planit2d wants snapping off | Nothing to set; small corrections possible | 40 cases, drag vs typing vs fine moving |
| Add: angle snapping in smart mode (15° when fast, whole degrees when slow) | 60°, 61°, 63°/27° asked; Sweet Home 3D's fixed steps; RoomPlot and Planoplan 45° | Angles reachable by drag | inside the 40 cases |
| Add: floor areas in 3D with typed heights | owner choice 1; Floorplanner's raised surfaces; RoomSketcher review asks for sunken rooms and steps | New flow | Journeys; each person adds one |
| Add (version): a magnifier while a finger drags a corner | RoughPlan; a finger hides the corner on a phone | Clearer aim; covers part of the drawing | Version; reach model and misplacement count |
| Add (version): type a size with its unit, like 5 m or 196 in, whatever the setting | REW accepts "2.5m", "8ft 2in", "98in" | One less trip to Settings | Journey: 500 cm typed as 5 m and as cm |
| Check: a drag never scrolls the screen instead | Planner 5D Android: corner drag scrolls | none if it holds | JM on 360 × 640 |
| Check: every wall shows its length or shows it on a tap, short walls too | Planner 5D: short walls hide their length | none if it holds | JM label audit |
| Check: a door fits on any wall at least as wide as the door | Planner 5D: doors can't go on short walls | none if it holds | JM |
| Check: shown sizes never round away what was typed | Floor Plan App: 152″ shown as 13 ft | none if it holds | JM: 152″, 500 cm, every sixteenth, unit switch back and forth |
| Check: a newcomer finds doors and windows | RoomScan: "I still don't know how to add those doors and windows" | none if it holds | JM newcomer |
| Investigate: sizes from a Bluetooth laser | magicplan and Chief take laser readings | Large; device support varies | 🚩 choice below |
| Proposal only: rotate the whole room 90°, copy a room | Planner 5D review | Small | not built unless asked |

**Extra acceptance checks beyond the owner's 24 (E1 to E12):**
E1 the side panel adds a door, a window, a slant and a corner by drag, both hands, 414 × 810 and 360 × 640, and folds away;
E2 smart snapping: each of 40 cases reports exact or not, pulls and time for drag, typing and fine moving;
E3 angles by drag: 60°, 61°, 117°, 153°, 90°, 45° each exact or not;
E4 floor areas: a stage, a riser and a step added, heights typed in 3D, saved and reopened;
E5 magnifier version timed and counted for misplaced corners;
E6 a size typed with its own unit;
E7 no drag ever scrolls the page or the view instead;
E8 every wall's length readable or shown on a tap;
E9 a door on a wall just wider than the door;
E10 no shown size differs from the typed one after unit switches;
E11 newcomer: first screen says what to do, doors and windows findable without help;
E12 speed: a drag in the 100 ft hall stays within two frames per finger step.

**Flows added (entry to exit):** side panel (open from the edge, drag a piece into the drawing, it lands where dropped or on the
nearest wall; fold the panel; undo removes the piece); floor area (3D or plan, pick Floor area from the panel or the Shape group,
drag its corners, face it to type its height, saved, undo); smart snapping (no settings; on or off in Snap).

**Reddit:** missing. Blocked in this environment's browser; the owner's Chrome was allowed but has not connected. To be read there
and added before the final JM report.

## 8. JM (run 2026-12-25 on commit bca0106, CI run 51813960903, all 14 checks green)

All results below come from GitHub Actions running the built page in headless Chromium with real touch events. The three people
are SIMULATED (scripts with a modelled hand), not real users. Times are modelled (keys 0.35 s, taps 0.3 s, drags 1.2 s, plus a
Fitts reach model), not measured on a phone. Pass/fail is used only for behaviour the scripts drove directly.

**1. Who and success.** Church (72 ft nave, 24 ft ceiling, stage), guitar bedroom (135″ wall, sixteenths, 61°, drum riser), apartment
in centimetres (500 cm wall, sunken living room, second unit). Success: each build finishes in the page with every owner item.

**2. Newcomer.** First screen says "Pick the shape of your room. Then type its sizes."; sizes still to measure carry "?". Doors and
windows sit in Add (and the pieces panel when on). Pass (journey "JM newcomer").

**3. Complete tasks (all 18 builds × 3 people).** Every required step passed in tap, buttons, left hand, 360 × 640, see-through, groups
on top, gestures, snapping off, the four panel builds and the magnifier build. New this round, passing for all three people: a raised
or sunken floor typed in 3D (stage 24″, riser 8″, sunken 18 cm). Touches and modelled seconds (church / guitar / apartment):

| Build | Drawing height | Church | Guitar | Apartment |
|---|---|---|---|---|
| Tap to edit (default) | 502 px | 153, ~44 s | 404, ~115 s | 121, ~34 s |
| With buttons | 453 px | 171, ~48 s | 420, ~118 s | 125, ~35 s |
| Left hand | 502 px | 155, ~46 s | 404, ~112 s | 119, ~35 s |
| 360 × 640 phone | 355 px | 153, ~44 s | 404, ~126 s | 121, ~34 s |
| See-through | 810 px | 155, ~46 s | 404, ~116 s | 119, ~35 s |
| Groups on top | 502 px | 155, ~47 s | 404, ~117 s | 119, ~35 s |
| Gestures on | 502 px | 155, ~46 s | 404, ~116 s | 119, ~34 s |
| Pieces panel | 502 px | 150, ~46 s | 396, ~117 s | 115, ~35 s |
| Panel + stick | 502 px | 150, ~48 s | 396, ~118 s | 115, ~36 s |
| Magnifier on | 502 px | 155, ~47 s | 404, ~117 s | 119, ~36 s |

(seconds are the reach model.) The pieces panel saves 2 to 8 touches but costs 1 to 3 s of reach, because it sits at the top of the
screen, away from the thumb. Recommendation: test the panel lower, just above the groups.

Smart snapping, 40 sizes (test/snap40-lab.cjs): dragging lands exactly on 34 of 40 with snapping on, 28 of 40 with it off, typing on 40
of 40. Typing is fastest on 30 sizes, a smart drag on 10 (round sizes like 10′, 72′, 99′, 500 cm, 60°, 75° in one pull). Misses with
snapping on: three ceilings dragged in the facing-a-wall view (both modes land at the far ends in fine moving: app or simulated hand,
not yet known), a window 12 cm from a corner, a 51′ 6 1/2″ wall and 153° (within 0.02°).

500 cm: typed in cm shows "500 cm" (stored 196.85 in = 499.999 cm: typed sizes are kept to 1/100 inch); ft-in shows "16′ 4 7/8″";
back in cm still "500 cm" (no drift); 5 typed in metres shows "5.00 m"; a fast drag from 480 lands on 500 cm in one pull. Picture:
room-lab-e-500cm.jpg (With buttons layout).

**4. Mistakes and recovery.** Too-small and too-large sizes refused or asked; broken-off touches, a second finger, turning the screen,
undo/redo of everything, keys closing on a tap or a drag, closed and opened again (room, floors, raised floors, settings): pass.
Found and fixed this round: a tiny pull on a picked wall opened the keys and then no drag worked; holding a wall still at the screen
edge in fine moving grew the room to 100 ft; a guide line with an end off screen crashed the drawing.

**5. Layout, reach, accessibility.** 29+ journeys green including button names and 44 px sizes; every number on its line and none
under the keys; thumb test 0.8 % of changing numbers under the thumb (limit 1 %, was 1.7 %); handles test green. Drag in the 100 ft hall
20 to 21 ms per finger step (within two frames). Features taken away: without pieces, stepped walls, the 63/27 slant and the cubby
cannot be made; without 3D, the ceiling and raised floors in 3D, the balcony floor cannot; without typing, most sizes cannot; without
undo, only the undo step. Needs a real thumb: the magnifier, the panel position, fine moving, snapping feel.

**6. Fixes by impact** (open): pieces panel lower (reach); ceiling drag in the facing view in fine moving (investigate); typed sizes
kept to 1/100 inch (decide whether to keep exact); Reddit still unread.

**7. Retest.** Every fix above was retested by the journey or test that found it, in the same CI run; all 14 checks green.

## 9. JM round 3 (2026-12-25, commit 68c797c, CI run 51818515057, all 14 checks green; people and hands simulated)

- Smart snapping, 42 sizes (the 40 plus 45° and 90°): a drag lands exactly on 42 of 42 with snapping on (was 34 of 40), 38 of 42 off, 42
  of 42 typed. What closed the gap: press, nudge and hold starts fine moving from the size it had (U-38); in fine moving a corner holds a
  whole degree within 0.06°. Still off with snapping off: 45° and 117° by drag, two others; snapping on is the default.
- Ceiling drag facing a wall: the simulated hand was at fault (its first nudge was 7 px, under the 8 px a drag needs when nothing is
  picked); with 10 px all ceiling sizes land.
- E3: 45° and 90° land in one pull with snapping on.
- E8: found that a picked wall showed no length when an equal wall opposite carried it (U, T, split rooms); fixed; every wall of six
  rooms now reads on the plan or with one tap.
- Check 18 (U-36): one swipe down on the buttons gives the whole drawing from all 8 states tested (nothing picked, wall picked, keys
  open empty, keys with 150 typed (kept), small 3D, large 3D, facing a wall, pieces panel). Not during a question that needs an answer or
  while drawing by finger.
- Pieces panel position: just above the buttons beat the top for all three people by 0.1 to 0.4 s (reach model); the top position was
  removed (U-33). It is still 1 to 2 s slower than the groups alone in the reach model while saving 2 to 8 touches.
- E6 Unit key (test, U-37): 5 m typed while sizes show in ft-in takes 5 touches (open, 5, unit, unit, Done); 275 cm in 5 too.
- Bluetooth laser: dropped (owner, relayed Dec 25 16:41 UTC).

## 10. Feel on a phone (2026-12-26, owner: "The numbers moving all over the place gets annoying and when I try to slide a wall to 20 ft, it's annoying. It doesn't snap the way I would expect")

Simulated, not a real phone. New check `test/feel-lab.cjs` (CI job "feel"): on the opening room, a thumb with tremor (1.1 px at 9 Hz),
a quick reach that misses by 8 % and overshoots 6 px, pauses to read, corrections, and a small roll at lift pulls the right wall until
the top wall reads the size: 20 ft on 414 x 810, 360 x 780 and 840 x 900, 16, 12 (shrinking), 25, 15, 18 ft 6 in, 6 m and 450 cm, each
with 3 thumbs. Every frame is recorded while the finger is down: number jumps against its wall, numbers that change side, numbers that
did not change but moved, floor area jumps, and changes after the size was reached.

- Before (commit 9dadf24): 0 of 30 pulls ended on the size. The view jumped 12 % smaller up to 7 times in one pull at the screen
  edge; a pause to read the number switched on fine moving after 0.35 s, so the next pull hardly moved; slow pulls skipped whole feet.
- Causes fixed: U-39 (whole feet catch at any speed and hold; zoomed out they still catch; numbers keep their place; area hidden while
  dragging), U-40 (smooth edge zoom, stopping 0.65 s on each whole foot; the next foot takes over from the held one while zooming; its
  clock is not reset by each finger move, which had stopped it on a phone; a wall let go at the edge re-fits the view), U-41 (fine
  moving after 0.8 s still; a quick pull leaves it).
- Found by the trace a miss now prints: 19 ft stayed held while the view zoomed, so 20 ft went by without stopping; on a 360 px phone
  the view zoomed out past the point where feet were 14 px apart, so no whole foot caught.
- Internally caught slip (prevention in place): the edge zoom stopped fine moving for a press in the edge strip, and the snap40 check
  dropped from 42 to 36 smart sizes without failing (it only reported). snap40 now fails CI when any smart-snapped size misses.
- Phone builders (help pages read Dec 26): Live Home 3D mentions snapping only to line up with other objects; magicplan gives exact
  sizes by typing in "Change Measurement"; Houzz uses alignment guides and typed lengths. None documents snapping lengths to whole feet.
- After (commit efc7369, CI run 51983683039, all 16 checks green): 29 of 30 pulls end on the size. 20 ft lands 9 of 9 (three phone
  sizes) in about 4 to 5 s; 25 ft 3 of 3 in about 8 s; 12, 15, 16 ft, 6 m and 450 cm every time; 18 ft 6 in 2 of 3 (half feet at the
  edge are the hard case; typing or fine moving away from the edge reaches them). The number being pulled jumped 0 times in 29 pulls
  and once in one; numbers that did not change never moved; the floor area never jumped. snap40: 42 of 42 by smart drag, 39 of 42 off,
  42 of 42 typed. Finger check: 0.6 % of changing numbers more than a quarter under the thumb.
- Still needs the owner's thumb: how the catch and the 0.42 / 0.65 s stops at the edge feel on their phone; the simulated thumb is not
  a real one.

## 11. Split a wall (2026-12-26, owner: "why can't I split the wall anymore?")

- Cause: U-29 (tap to edit, Dec 25) left a picked wall with only Delete and kept splitting under Shape > Corner (drag it onto a wall).
  That was my call, and the owner could not find it on the phone. Nothing failed because the split journey ran only in the older
  layout with buttons. Logged as a regression caught by the owner.
- Fix (U-42): Split beside Delete on a picked wall in tap to edit; the tile is called Split in both layouts. Same gap found for
  Slant on a corner (also only under Shape): a picked corner offers Slant now.
- Prevention: a tap-layout journey splits a wall with Split, pulls one half into a step, undoes, and splits with the Corner piece.

## 12. Handles, steady numbers, drop preview, 90° (2026-12-26 evening, owner's phone list; U-43)

- Probe first (414 x 810, simulated thumb): a corner drag moved numbers 42 times (square room) and 72 times (L room); angle numbers had
  no hold at all and length numbers flipped sides of their wall; 90° had no snap or signal; carries did draw a preview, identical to
  the room and well above the finger.
- After (CI job edits): handle under the finger in 93 to 97 of every 98 frames, turning 30° then 70° with the touch; angles cover a
  handle 0 times (4 drags, 5 room shapes at rest); numbers jump 0 times and never leave the drawing; all 10 pieces show a drop spot
  and their preview; 90° catches, slides along the square, shows the mark, holds when let go.
- Not tested on a real phone: whether the phone reports the touch's angle (the handle falls back to the thumb model if not), the
  tick, and how the glide looks.

## 13. Handles are the corner dots (2026-12-27, owner's screenshot; U-44)

- Cause of the second ring: two dots per corner, the handle dot at the inner corner and the plan's own dot at the wall's outer edge.
- Fix: one 28 px dot per movable corner on the middle of the wall's corner, touch place 48 to 60 px; 90° mark moved inside the room,
  clear of the dot; finger-angle oval removed (misread).
- CI (job edits): dot count, size and touch place in 5 rooms on two phone sizes; no second ring when any corner is picked; the 90°
  mark never touches a dot.
