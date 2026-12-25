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
