# 2D builder: four new designs and a test page (2026-12-22, updated 2026-12-23)

Owner requests: U-20 (two designs), U-21 (two more), U-22 (test everything the assistant is unsure about).
Modes used: UF, UFI, FA, JM, DDS (`docs/OWNER_MODES.md`).

**Status:** four working prototypes and one test page, all web pages. The Android app's builder is unchanged. The owner
has not yet approved the requirements in section 1 or chosen a design.

| Design | Page | Same page as a file | Source |
|---|---|---|---|
| A. Draw your room | https://claude.ai/artifact/QypBBNNNbu2fYvWRwyeeex | `docs/builder-dds/dist/draw-your-room.html` | `src/draw.html` |
| B. Face each wall | https://claude.ai/artifact/TvqsnHkPEfw9CPbLtdxgMJ | `docs/builder-dds/dist/face-each-wall.html` | `src/face.html` |
| C. One thumb | https://claude.ai/artifact/WNogdnrQ3U3xcrwmQfKzjB | `docs/builder-dds/dist/one-thumb.html` | `src/thumb.html` |
| D. From the doorway | https://claude.ai/artifact/NNxMP5YERHk9DovhurGr4E | `docs/builder-dds/dist/from-the-doorway.html` | `src/doorway.html` |
| **Test page**, 14 small tests | https://claude.ai/artifact/AucchfKMUajYic9NNcrBAQ | `docs/builder-dds/dist/tests/` (5 files) | `src/tests.html` |

All four share one set of room rules (`src/core.js`): sizes, magnets, doors and windows. Everything you see and touch was
designed separately for each.

## 1. Requirements (assistant's draft, not approved)

The owner asked for new requirements instead of the existing builder ones ("Don't read existing build requirements,
make your own requirements and show me").

**Goal:** a 10-year-old, first time, no help, finishes their own room in under 2 minutes. "Finished" means the right
shape and lengths, with every door and window in place.

1. The first move is obvious within 5 seconds. No tour, no account.
2. The room is always closed: no gaps, no crossed walls.
3. Corners are square unless you ask for an angled one.
4. A length is the number your tape measure shows, inside wall to inside wall.
5. Any length can be set exactly, to ¼ inch. A length nobody has set is marked as a guess.
6. A length you set never changes by itself. If lengths can't all be true, the app shows which ones and asks.
7. The app asks only for lengths it can't work out (2 for a four-wall room).
8. Doors and windows: one tap to add, one drag to place, live gaps on both sides.
9. Handles a box, an L-shape, a nook, a bump-out and an angled corner, with one way to make each.
10. Magnets pull to the middle, even gaps, the same gap, in line and whole feet. One acts at a time, and it is named on
    screen. Nothing jumps, you can stop right beside a magnet, and there is an off switch.
11. Undo and redo are always visible. One action is one undo.
12. It saves itself.
13. Everything also works by tapping, without dragging.
14. Buttons are at least 48 dp. The finger never covers the number. Nothing scrolls, folded or unfolded.
15. At most 4 main buttons. Others appear only when the thing you tapped can use them.

**Left out:** furniture, colours and materials, wall thickness, layers, grid settings, coordinates, several rooms at
once, template gallery, tutorial, 3D, ceiling height (a later step).

## 2. UF: what users say

Limits: only the GitHub issue was read in full. The other pages are blocked by this computer's network, so those rows
come from search excerpts. The search tool cannot open Reddit, so there is no Reddit evidence. Older findings come from
`docs/BUILDER_UX_RESEARCH.md` (App Store and Google Play reviews, 2026-10-26).

| Group | Finding | Source and date | Confidence |
|---|---|---|---|
| PRESERVE | Typing exact lengths, live numbers while dragging, starting from two numbers, locked sizes, fractions, undo | `BUILDER_UX_RESEARCH.md`, many reviews | High |
| IMPROVE | Snapping you can't get out of. "the snapping to 0.5m makes it impossible to trace accurately enough" | [pascalorg/editor #242](https://github.com/pascalorg/editor/issues/242), opened 2026-04-15, closed 2026-07-19 | High (read in full) |
| IMPROVE | Walls pulled to 90° with no off switch | [magicplan feature request](https://magicplan.canny.io/feature-requests/p/floor-plan-integrity-issues-during-room-creation-connection-assembly-snapping), undated | Medium |
| IMPROVE | A wall jumps to a point and the user can't tell why | [DesignFiles request](https://designfiles.featurebase.app/p/new-snapping-feature-on-floor-plan-bring-back-the-nudge), undated | Medium |
| IMPROVE | Typed numbers don't match the tape, because length is measured along the middle of the wall | [Sweet Home 3D forum](https://www.sweethome3d.com/support/forum/viewtopic.php?p=11229), undated | Medium |
| IMPROVE | Measurements get in the way of the plan | [Palette Home, App Store review](https://apps.apple.com/gb/app/palette-home/id863936287), undated | Low (one review) |
| ADD | One easy way to make a nook. RoomSketcher reviewer: walls can't be split after drawing. SmartDraw offers it in one menu click | [RoomSketcher](https://apps.apple.com/us/app/roomsketcher/id1082324789), [SmartDraw](https://www.smartdraw.com/exploresd/add-corners-alcoves.htm), undated | Medium |
| ADD | Ignore snapping for one move without opening settings | [Free Room Planner help](https://freeroomplanner.com/help/draw-and-measure), undated | Medium |
| AVOID | A magnet switch that does nothing | [Home Design 3D, Steam](https://steamcommunity.com/app/420000/discussions/0/1630790506927080867), 2019 | Low (one thread) |
| AVOID | One edit that moves other walls, rounding that lies, lost work, unclear icons, cramped panels | `BUILDER_UX_RESEARCH.md` | High |
| INVESTIGATE | Is tapping or dragging easier for ages 9 to 11? No study found that compares them. Nearest: at dragging, a stylus did about 9 % better than a finger ([28 children, 2019](https://www.yorku.ca/mack/interact2019.html)) | see link | Open |
| INVESTIGATE | How many real rooms are L-shaped or have an angled corner? No source found | none | Open |

## 3. UFI: ideas from elsewhere

| Idea | Where it comes from | Used in | How sure |
|---|---|---|---|
| Stand in the room and do one wall at a time, seen from the front. Doors and windows become big things to touch instead of thin lines | 18th-century drawings with the walls folded out ([Soane Museum](https://www.soane.org/node/123)). Children of 8 to 10 often mix the two ways of drawing a space in one map; older than 10 they tend to draw a plan ([review](https://hrcak.srce.hr/file/360790)). "Imagine you are the turtle", from [Logo](https://el.media.mit.edu/logo-foundation/what_is_logo/logo_primer.html) | B | Inferred |
| Lines straighten while you draw, not after | Procreate straightens a line after you stop ([QuickShape](https://help.procreate.com/procreate/handbook/guides/quickshape)). Doing it live is my own step | A | Speculative |
| A tape measure as the control for a number | My own idea. Typing is always one tap away | B | Speculative |
| Magnets that hold for a moment but never jump, so the place beside a magnet stays reachable | [Snap-and-go, 2005](https://www.microsoft.com/en-us/research/?p=154188); [Oh Snap, 2011](https://dl.ifip.org/hal-01591796v1): 40 % better than no snapping on a touch screen, and still good next to the magnet | A, B | Demonstrated in studies |
| Ask only for the sizes that can't be worked out | Own calculation: 2 for a box, 4 for an L-shape | A, B | Demonstrated by test |
| When sizes clash, show which one could be wrong and what it would become | Answers the "one edit moves other walls" complaints | A, B | Inferred |
| Tell the room the way you walk it: which way, how long, next wall | The turtle from Logo again. Land surveyors write a boundary down the same way (general knowledge, no source looked up) | C | Inferred |
| One wheel under the thumb changes whichever number is lit | My own idea, close to the dial on a camera (no source looked up) | C | Speculative |
| Start where you stand: pull the floor out of the doorway into the room | My own idea | D | Speculative |
| Number drums, like setting an alarm on a phone | A control most people know (no source looked up) | D | Inferred |
| Carry windows, doors and pieces of floor in from the hallway | My own idea | D | Speculative |
| Few buttons in one row | One row of buttons was fastest in a [2026 study with 120 people](https://cs.uwaterloo.ca/~dvogel/gi2026/papers/1026b.pdf). It tested choosing commands, not room apps | A, B | Partly demonstrated |

The same for all ideas:
- **Android:** possible with the drawing tools the app already uses. Inferred, not built.
- **Cost:** no service, no account, no paid licence. Fonts Archivo, Lexend, Barlow Condensed, Spline Sans, Gabarito and
  Atkinson Hyperlegible Next: SIL Open Font License 1.1, commercial use allowed.
- **Privacy:** the room stays on the phone. The test pages load their fonts from Google; the app would carry them.
- **Risk:** B and C take more touches than A and D when a room has many corners.
- **Smallest experiment:** the test page (section 8).

## 4. FA: what you need and what you don't

| Decision | What | Why |
|---|---|---|
| Keep | Shape, exact sizes, doors, windows, undo, redo, magnets, feet or metres | Without these the room is wrong or can't be fixed |
| Automate | Closing the room, square corners, the wall across, the order of questions, saving, keeping a door's distance to its corner | The app can work these out |
| Combine | The number is both the label and the button to change it. A nook pulled into the corner becomes an L-shape | One way to do each thing |
| Show only when it can be used | Door and window: width, flip, remove, move a little. Walls: make flat, angled corner | Keeps the screen calm |
| Move to later | Ceiling height, heights of windows and doors (U-06 is still open) | Not needed for the floor shape |
| Remove | Furniture, colours, wall thickness, layers, grid settings, coordinates, template gallery, tutorial, 3D, turning the view by hand | Little use for this goal, and each one adds buttons |

Removing these is a proposal. The owner decides.

What C and D do with the same list:

| | C. One thumb | D. From the doorway |
|---|---|---|
| Combine | One wheel for every number. Its arrows lay walls, walk along them and move doors. Its middle is always "next step" | L-shape, nook and bump-out are one idea: more floor or less floor |
| Automate | The last wall closes the room. The first real size gives the drawing its scale | The first door is there from the start: you stand in it. The next question comes by itself |
| Remove | Dragging on the plan | Typing. Sizes are spun, never typed |

## 5. Each requirement, and how it was checked

"Pass" means a program did it with real touch events in a phone-sized browser. It does not mean a phone or a person.

| # | Check | Result |
|---|---|---|
| 1 | Watch a person's first 5 seconds | **Not tested.** Needs a person |
| 2 | Random poking, room checked all the time | Pass in all four: no broken room in the last sessions (section 7) |
| 3 | Shaky drawings, in A. The others have no freehand drawing | Pass: 180 of 180 with the intended corners, on three screen sizes |
| 4 | There is no wall thickness; every size is inside wall to inside wall | By design |
| 5 | Quarter inches, metres, wrong and impossible numbers | Pass in all four |
| 6 | 20,187 random rooms: draw badly, then set the true sizes (shared rules) | Pass: 0 refused, 0 wrong, 0 shown as certain but false |
| 7 | Count the questions | Pass: 2 for a box. D asks a third one: where the door is |
| 8 | Add, move, set a gap exactly, change the width | Pass in all four |
| 9 | Make each shape and undo it | Pass in all four |
| 10 | Every magnet by name, no jumps, stop beside it, switch off | Pass in all four |
| 11 | Undo to the start and redo to the end, in every random session | Pass in all four |
| 12 | Close the page in the middle and open it again | Pass in all four |
| 13 | A whole room with taps only | Pass in all four |
| 14 | Touch size of every button, distance from finger to number | Pass in all four |
| 15 | Count the main buttons | A: 3. B: 4. C: 3 and the wheel. **D: 5 things to carry in, one more than the rule allows** |

## 6. How the four differ

| | A. Draw your room | B. Face each wall | C. One thumb | D. From the doorway |
|---|---|---|---|---|
| You are | above the room | in the room, facing one wall | walking along the walls | in your doorway, looking in |
| First move | draw around the walls | answer "How long is it?" | push an arrow the way your wall goes | pull the floor into the room |
| Sizes | tap the number and type | slide a tape measure, or type | turn the wheel, or type | spin number drums |
| Order | any | wall by wall | wall by wall, then walk anywhere | one question at a time |
| Door, window | press, then drag along the wall | press it on the wall you face | walk there and press | carry it in and drop it on a wall |
| Nook | draw it, or tap a wall | "Not flat?" | "Nook", then turn the wheel | "More floor" or "Less floor" |
| Look | black, white, one red-orange | a colour for each wall, yellow tape | deep blue, one white wheel | green tiles, dark hallway, red door |
| Strong at | odd shapes; everything visible | one clear question | one hand; the other holds the tape | fewest touches, no empty page |
| Weak at | the first stroke takes nerve | rooms with many corners | most touches; the wheel must be learned | no typing; "more floor, less floor" must be understood |

**Touches a program needed**, same kind of room for all four, every size and place exact, no mistakes:

| | A | B | C | D | Mix: A's shape, then B |
|---|---|---|---|---|---|
| Plain room, door, window | 24 | 28 | 34 | **18** | |
| L-shaped room, door | 25 | 35 | 36 | **21** | 38 |
| Room with a nook, door | 30 | 38 | 46 | **20** | |

Few touches is not the same as fast or easy: spinning a drum takes longer than pressing a key. Only people can show
that. These numbers replace the older ones (A 18, B 21), which did not set the places of the door and window exactly.

## 7. JM: walking through all four

### Tested on the final builds
| | A | B | C | D |
|---|---|---|---|---|
| Journeys, all pass | 32 | 40 | 43 | 46 |
| Random poking: sessions × pokes without a fault, final file | 20 × 45 | 10 × 45 | 15 × 40 | 33 × 45 and 5 × 40 |
| Texts measured, light and dark, upright and sideways | 1,982 for A and B together | | 1,352 | 1,958 |
| Time per picture, processor slowed 4 times, middle | 6.5 ms | 14.7 ms | 2.9 ms | 1.9 to 4.8 ms |

- Room rules: 23 of 23 tests.
- No text below the contrast limit (4.5 : 1, or 3 : 1 for large text) or below 13 px. Nothing cut at 130 % text size.
- No button smaller than 48 × 48 px to a finger, on three screen sizes.
- C and D: 180 odd rooms, no number on another number, on a wall or off the plan. In D 25 of 1,138 numbers need a light
  plate to be readable.
- B, 6,400 random rooms: every size is asked with "Next wall" alone, and every wall it asks about can be seen.
- New on 2026-12-23: all journeys and the random poking also report any tap that lands on something it did not begin on.

### Faults found after the owner had the pages (2026-12-23), most serious first
All four are repaired in the live pages. The designs themselves were not changed.

1. **A: a drawn nook could vanish on the unfolded screen.** Steps were judged in plan inches, so on a large screen a step
   drawn up to 12 mm deep counted as a wobble. Reproduce: 852 × 860 px, draw a nook 75 px deep: 0 of 2 kept. Now judged by
   finger distance: 2 of 2 kept from 60 px (about 1 cm), and 180 of 180 shaky drawings still right (`test/depth.cjs`).
2. **A: a tap on a number low on the plan could also type into the keypad** that opened under the finger, and give wrong
   inches. Reproduce: 414 × 650 px, 5 of 10 places. Now 0 of 10; a journey checks it.
3. **B: half of a nook's handles did nothing** on a screen as small as the folded phone, because the touch area of the
   depth number lay over them. A drag there now takes the handle; a tap still opens the number. A journey on four screen
   sizes fails without the repair and passes with it.
4. A: a script error when zooming began in the same moment as a second touch (found by random poking).

### Faults found while building C and D
- C: a thumb resting on the wheel, or a touch between two arrows, counted as a push.
- D: crash on a tap right after a question closed; metres with untouched numbers could not be confirmed (dead end); a door
  or window's own number could not be tapped; in landscape OK and Undo were 28 px high; numbers lay on walls or on each
  other in odd rooms; names of the pieces cut at 130 % text; weak contrast of guesses in the dark theme.
- Both files had a stray block of my own script at the end (invisible). Removed; the build now refuses such a file.

### Faults found in the first round (2026-12-22), A and B
1. True sizes typed into a badly drawn room were refused (up to 7 % of T-shapes) or gave a wrong room without saying so
   (up to 25 % of Z-shapes, 13 % of L-shapes).
2. A wall typed as 12 ft became 10 ft and still showed as set, after an angled corner was added.
3. "Make flat" left a changed wall marked as measured.
4. B: in rooms with several short walls, some sizes were never asked (42 of 960), and some walls it asked about were
   hidden behind another wall.
5. The keypad could go dead in three ways: a swipe while typing, and Settings opened while typing (two forms).
6. When sizes clashed, the question did not show the size you had typed. In A, dragging a wall meanwhile could undo the
   drag.
7. A: only 23 of 40 shaky drawings came out right at first.
8. A: the room could be pushed off the screen, and "Fit room" was hidden behind the keypad.
9. B: a second finger on the tape caused a script error.
10. B: a nook added next to a door showed a 4-inch strip instead of the wall.
11. The floor area was shown as a fact while sizes were guesses. It now says "About".
12. Smaller: weak contrast on "Next wall", touch areas of 42 px, Settings cut off sideways, an extra tap after each typed
    size in B, labels on top of each other.

### Settled by a program (2026-12-23)
- **Screen reader** (the names a reader would get, not TalkBack itself): every control has a name in all four. **Not ready
  for blind users:** A, B and C say almost nothing after a step, the focus is lost when Settings opens (A, B, D) or the end
  sheet opens (A), and in D several walls sound the same. On the to-build list; not repaired in the prototypes.
- **Large text:** all four are fine at 130 %. At 150 % up to 3 labels are cut. At 200 % A, B and C break (13 to 27 cut
  labels), D has 2 to 4.
- **Pulling a wall can't be exact on a phone:** 1 inch is about 2 px (0.35 mm), 1 cm less than 1 px. Exact sizes need
  typing, the wheel, the drums or the tape.

### Not tested
- A real phone, a real child, any real person. **"Under 2 minutes" and "a 10-year-old can do it" are not proven.**
- TalkBack, vibration, Android's own back gesture, the phone's own font setting.

### Weak points I know of
- A: the small arrows next to a number show which way the wall can be pulled. Someone could read them as the direction
  of the size (asked in the test "Someone who has never seen it").
- A: on the folded phone a nook drawn less than about 6 mm deep is still taken for a wobble.
- Angled corners are 45° only. Other angles, round walls and pillars in the middle of a room can't be made.
- A room is one shape. Several rooms at once were left out.

## 8. The test page: one small test for each open question

| Test | Open question it answers |
|---|---|
| A plain room, four times | Which design is fastest and best liked for a normal room |
| An L-shaped room | Which design copes with more corners, and if the mix of A and B is better |
| A room with a nook | Which way of making a nook is clear |
| Five ways to set a size | Typing, pulling, wheel, drums or tape, for exact and for rough sizes |
| How strong the magnets are | The strength, compared blind |
| When drawn lines go straight | While drawing or after lifting the finger |
| Moving a wall | At once or tap first (difference 1 in section 9), and what shows that a wall can be moved |
| Empty page or ready box | How a new room begins (difference 2 in section 9) |
| How strong the buzz is | The length of the vibration |
| Sizes that can't all be right | Which of the four questions is clearest |
| Your own room | What is missing for a real room |
| Someone who has never seen it | The 2-minute goal, with a beginner |
| The rooms in your home | How common odd shapes are (differences 4 and 5 in section 9) |
| What your phone does | Real screen size, picture rate, and strokes along the edge |

- **How it works:** the page gives a room with its sizes, starts a copy of a design, measures time and touches, compares
  the result with the notes and asks one or two questions. Every step can be paused, skipped or stopped and carried on
  later.
- **What is saved:** touches and strokes inside the tests, times, answers. No names. Only the page's owner can read or
  change it (database rule), and the assistant can read it from the owner's chat. Nothing is sent anywhere else.
- **The copies are made from the live designs** (`src/variants.mjs` adds the switches, `src/harness.js` the measuring). If a
  design changes where a switch belongs, the build stops.
- **Checked by programs:** all 14 tests from the first press to the saved result, on the folded and unfolded screen size,
  in feet and metres; 13 things that go wrong (stopped, skipped, no saving, late saving, saving refused, a design that does
  not load, the phone on its side); 1,813 texts and every button on four screen sizes; opened and saved once in the
  artifact viewer.
- **Limits:** the first design you try teaches you something for the next one, so each test uses another order. One
  person's times are a hint, not proof. Notes with many sizes are crowded on a screen of 360 × 640; tapping them
  opens them large.

## 9. Where this differs from the older builder rules

From memory, because the owner asked me not to read them again. If a design is chosen, these need the owner's yes:
1. Older: select a wall before you can drag it. A and D: drag it straight away (undo is one tap). C: no dragging.
2. Older: start from a ready rectangle. A and C start empty (A has the box as a button). B starts with a box. In D your
   first pull makes the box.
3. Older: the view can be turned. New: it can't. In B the small plan turns with you.
4. Older: any angle. New: 45° corners only.
5. Older: ceiling height in the builder. New: a later step.

## 10. Open for the owner

🚩G🤷 **Which design goes on?**
1. **Decide after the first three tests (recommended).** They compare exactly this. Nobody, the assistant included, has seen
   a person use any of the four.
2. **D.** Fewest touches in all three room shapes, and never an empty page. Costs: no typing, and five things to carry
   instead of four.
3. **A.** Any shape is one stroke, and exact sizes are typed.
4. **B.** Always one clear question. Best if feeling lost is the bigger worry.
5. **C.** Best if the phone has to work in one hand while the other holds the tape.
6. **A mix**, for example D's start with A's typing, or A's shape with B's walk along the walls.
7. Something else.

Other open items: changes to the requirements in section 1, and the five differences in section 9.

## 11. Running the checks

From `docs/builder-dds` (needs Node and Playwright with Chromium):

```
node build.mjs                      # builds dist/ and test/pages/
node --test test/core.test.cjs      # room rules
node --test test/judge.test.cjs     # the test page's comparison of a room with the notes
node test/journeys-draw.cjs         # A, 32 journeys (PART=1/2 and PART=2/2 run them in two halves; same for the others)
node test/journeys-face.cjs         # B, 40
node test/journeys-thumb.cjs        # C, 43
node test/journeys-doorway.cjs      # D, 46
node test/depth.cjs                 # A: how deep a nook must be drawn, by screen size
node test/reach.cjs                 # B: every size asked, every wall visible
node test/labels.cjs                # C and D: numbers on top of each other, on walls or off the plan
node test/look.cjs [thumb|doorway]  # contrast, cut text, large text
node test/touch.cjs                 # touch size of every button
node test/names.cjs                 # what a screen reader is told
node test/poke.cjs draw 1 10 45     # random poking: page (draw, face, one, from), first seed, sessions, pokes
node test/speed.cjs                 # time per picture; run it alone
node test/tests-page.cjs [name]     # the test page: 14 tests and 13 things that go wrong (WIDE=1, METRIC=1, DARK=1, SIZE=360x640)
node test/tests-look.cjs            # texts and buttons of the test page
node test/notes.cjs                 # the notes: numbers that touch each other
```

## 12. Design E: room size limit, tape check, side control test (2026-12-25, branch `claude/project-thread-mzugos`)

Owner's list (2026-12-25): test the measurement wheel/button, check the thumb-angle handles, cap the room size ("like 4000 ft"),
try side buttons or scrollers like a laptop pointing stick. Made from `claude/new-session-7qrh7s` at 24af9b2; that branch is untouched.

- **Room size limit.** Cause: a wall pulled out of sight takes the view along (`seen()` in `src/lab.html`), so each pull to the
  edge made the room larger with no end. Typing stopped at 200 ft; pulling, corners and drawing had no limit. Now `Poly.MAX` in
  `src/poly.js` (1200 in = 100 ft = 30.48 m) limits width and length in `Poly.check`, for every way of changing the room, and the
  hint says "A room can be up to 100′ across." **100 ft is the assistant's default, not an owner decision.** A room saved larger
  before this keeps its own size as its limit and can only get smaller.
- **Custom consulting popup** (owner, same day: "If it's over a certain amount of ft, have the app setup a popup for custom consulting
  with a phone number or button to contact"). When a pull, the side control, drawing or a typed size runs into the limit, a popup
  opens once the finger is off, at most every two minutes. Its contact is one setting, `CONSULT` in `src/lab.html` (phone, email,
  link). **Empty until the owner gives the real details**: then the popup says contact details are not set up yet. Closing it brings
  back a size that was being typed. The threshold is the same 100 ft as the limit.
- **Tape above the number keys** (design E's measurement slider; design C's wheel is unchanged): a journey now slides along it and
  checks that the roll of a lifting thumb does not change the mark.
- **Side control (test).** Settings > Side control (test): Off (default), Stick, Tuner. Stick: push to keep the picked wall, corner,
  door or window moving, light push slow, far push fast (to 30 in/s), sixteenths kept. Tuner: roll a strip, one notch = one step
  (Snap > Step). The plan leaves it a strip of its own at the edge.
- **CI.** `.github/workflows/builder-e.yml` runs the room rules, all journeys, the handle check and the finger check in GitHub Actions
  on every push that touches `docs/builder-dds`. Result on the last push: rules pass, 70 of 70 journeys pass, handle check passes.
  The finger check (U-26) fails with 1.7 % of changing numbers more than a quarter under the thumb (limit 1 %), the same as before
  these changes; worst on wide screens, `across` distances in U rooms and door/window gaps in slanted rooms.
- **Android builder** unchanged (U-20). It has no room size limit either (zoom down to 5 px/m, no length check).
- **U-28, same day, after the owner tried the test page.** Small dots on the corners that can move (splits included) replace the
  large ovals; walls are pulled by the wall itself. The dots show and dragging works with the buttons hidden (it was switched off
  there). Face it and Face a wall are gone from the plan; the 3D view keeps Face a wall, and typing the ceiling height goes through
  3D. Tests: journeys for each; the oval journeys are removed; `test/handles-lab.cjs` now checks dots and walls. CI now also checks
  that every page's scripts parse (a comment once cut off the end of a function and the page did not run).
- **U-29, same day (tap to edit).** The next-step button ("Type the left wall"), Done and the walk row with the picked thing's
  name are gone; a tap on an empty spot ends a pick. A second tap on the picked wall, corner, door or window types it, and a picked
  corner always shows its angle. The tray keeps only what a tap cannot do (Delete; Turn and Copy for a door; Copy for a window;
  Move alone or Make square for a corner). Corner and Slant stay under Shape; the ceiling is typed in 3D. The older layout stays as
  Settings > Layout (test) > With buttons. The dock keeps its fixed height (U-24/U-25), so the freed space is not yet the drawing's.

### 12.1 Three simulated people (UF, FA, JM; 2026-12-25)

All results here are **simulated**: a script drives real touch events in Chromium in GitHub Actions at 414 × 810, with modelled
times (tap 0.3 s, drag 0.9 s, look 0.3 s). Nobody used a real phone or a real thumb. Script: `test/personas-lab.cjs`, run in CI as
`personas`, in three layouts: tap (tap to edit, right hand), buttons (the older layout), tap-left (tap to edit, left hand).

- **Church planner:** T shape, a 72 ft nave wall, stepped front, a 60° corner, a cut corner meeting its walls at 63° and 27°,
  a 24 ft ceiling in 3D, a wall length edited in 3D, floor and ceiling hidden and shown, a balcony as a second floor, Share.
- **Guitarist's small bedroom:** 135″ typed and shown as 11′ 3″, every sixteenth from 1/16 to 15/16, a closet cubby 24″ deep,
  a 61° corner, a door and a window, an 8′ 1 1/2″ ceiling in 3D, the side tuner, left hand and dark canvas, undo and redo of
  every step, close and reopen.
- **Apartment owner (cm):** L shape, a 500 cm wall, a mistake refused and fixed, the buttons hidden while dragging, full screen with
  a wall picked, a wall length edited in 3D, a second unit as another floor, Export.
- **Snapping:** a simulated hand pulls a wall to 135″, 141 1/2″, 144 1/8″ and 150 5/16″ on firm and soft magnets with steps of
  1/2″, 1″ and 1/8″, with magnets off, with fine moving (hold still), and typed.

**Result (CI run 51800592240, commit 112e2d3):** every required step passes in all three layouts; rules pass; 72 of 72 journeys pass;
the handle check passes; the finger check still fails at 1.1 % (limit 1 %; it was 1.7 % before this branch).

| Layout | Church | Guitar room | Apartment |
|---|---|---|---|
| Tap to edit | 134 touches, ~45.6 s | 379, ~115.2 s | 100, ~31.1 s |
| With buttons (older) | 148, ~49.8 s | 391, ~118.8 s | 100, ~31.1 s |
| Tap to edit, left hand | 136, ~46.2 s | 379, ~115.2 s | 98, ~30.5 s |

Fastest way to each size (simulated hand, aim off by 1.5 px + 4 %): 135″ firm magnets with 1/2″ steps (~1.7 s); 141 1/2″ typed
(~3 s); 144 1/8″ typed (~2.7 s); 150 5/16″ fine moving (~2.8 s). Dragging with any magnet setting missed three of four sizes in 8
pulls: a correction under 8 px never starts a drag, so the hand gets stuck a few inches off. Fine moving reached every size.

Changes made because of these runs, each tested in CI:
1. Square corners offer Type angle (buttons layout); tap to edit types it on a second tap.
2. An angle refused by typed sizes offers which typed wall to let change (one, else two together), or keep it.
3. An angle that cannot turn the wall after a corner turns the wall before it (the church's 60° corner).
4. Fine moving: hold still while dragging, then 8 px of finger is 1/16″ (1 mm in metric), from the size shown.
5. A new slant in a large room is long enough to tap its two corners apart (it was 6–11 px in a 100 ft hall).
6. A second tap on the picked corner types its angle even where another size's label lies over the corner.
7. U-29 tap to edit (owner's request), compared with the older layout above.

Findings not changed: with every size typed nothing can be dragged, so no dots show (as designed: typed sizes hold); after a size is
typed the keys move on to the next size, so the next tap on the drawing only closes them; in 3D the floor can only be hidden or
shown, not edited. Transparency: nothing lies over the drawing (the side control and the small 3D model have strips of their own),
so see-through tools would only make numbers harder to read; none added.
