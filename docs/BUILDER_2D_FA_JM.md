# 2D builder: two new designs (2026-12-22)

Owner request U-20. Modes used: UF, UFI, FA, JM, DDS 2 (`docs/OWNER_MODES.md`).

**Status:** two working prototypes as web pages. The Android app's builder is unchanged. The owner has not yet
approved the requirements in section 1 or chosen a design.

| | A. Draw your room | B. Face each wall |
|---|---|---|
| Test page | https://claude.ai/artifact/QypBBNNNbu2fYvWRwyeeex | https://claude.ai/artifact/TvqsnHkPEfw9CPbLtdxgMJ |
| Same page as a file | `docs/builder-dds/dist/draw-your-room.html` | `docs/builder-dds/dist/face-each-wall.html` |
| Source | `docs/builder-dds/src/draw.html` | `docs/builder-dds/src/face.html` |

Both share one set of room rules (`src/core.js`): sizes, magnets, doors and windows. Everything you see and touch was
designed separately.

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
| Few buttons in one row | One row of buttons was fastest in a [2026 study with 120 people](https://cs.uwaterloo.ca/~dvogel/gi2026/papers/1026b.pdf). It tested choosing commands, not room apps | A, B | Partly demonstrated |

The same for all ideas:
- **Android:** possible with the drawing tools the app already uses. Inferred, not built.
- **Cost:** no service, no account, no paid licence. Fonts Archivo, Lexend and Barlow Condensed: SIL Open Font
  License 1.1, commercial use allowed.
- **Privacy:** the room stays on the phone. The test pages load their fonts from Google; the app would carry them.
- **Risk:** B takes more taps than A when a room has many corners.
- **Smallest experiment:** each page has a test clock from the first touch to Done. One person, one real room, both pages.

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

## 5. Each requirement, and how it was checked

"Pass" means a program did it with real touch events in a phone-sized browser. It does not mean a phone or a person.

| # | Check | Result |
|---|---|---|
| 1 | Watch a person's first 5 seconds | **Not tested.** Needs a person |
| 2 | Random poking, room checked all the time | Pass, no broken room in the last 97 sessions |
| 3 | 40 shaky drawings, in A | Pass, 40 of 40 with the intended corners |
| 4 | There is no wall thickness; every size is inside wall to inside wall | By design |
| 5 | Typing 11 ft 4 ½ in, metres, wrong and impossible numbers | Pass |
| 6 | 20,187 random rooms: draw badly, then type the true sizes | Pass: 0 refused, 0 wrong, 0 shown as certain but false |
| 7 | Count the questions | Pass: 2 for a box |
| 8 | Add, drag, type a gap, change the width | Pass |
| 9 | Make each shape and undo it | Pass |
| 10 | Every magnet by name, largest step per pixel, stop beside it, switch off | Pass: at most 4.3 px of movement for 1 px of finger |
| 11 | Undo to the start and redo to the end, in every random session | Pass |
| 12 | Close the page in the middle and open it again | Pass |
| 13 | A whole room with taps only | Pass |
| 14 | Touch size of every button, 5 screen sizes, distance from finger to number | Pass |
| 15 | Count the main buttons | A: 3. B: 4, plus the answer button and a back arrow |

## 6. How the two differ

| | A. Draw your room | B. Face each wall |
|---|---|---|
| You are | above the room, looking down | in the room, looking at one wall |
| Start | an empty page: draw around the walls with one finger, or "Start with a box instead" | a wall and a question: "How long is it?" |
| Sizes | tap the number on a wall and type | slide the tape measure, type, or accept a guess ("It's 12 ft") |
| Order | any order | wall by wall, clockwise, until Finish |
| Nook | draw it, or tap a wall | "Not flat?", then "A part goes back" |
| Look | black, white and one red-orange | a colour for each wall, wooden floor, yellow tape |
| Touches: 12 ft 4 in × 10 ft 6 in with a door and a window | 16 taps + 2 drags | 20 taps + 1 drag |
| Strong at | odd shapes, speed | never being lost, exact doors and windows |
| Weak at | the first stroke: you have to dare to draw | rooms with many corners |

## 7. JM: walking through both, twice

### Tested on the final build
- Room rules: 23 of 23 tests.
- Journeys: A 29 of 29, B 35 of 35.
- Random poking (taps, drags, second fingers, interruptions, reloads): 30 sessions of 45 pokes on the last two builds,
  no faults. 67 more without faults on the builds before those. Earlier sessions did find faults; they are listed below.
- B, 6,400 random rooms: every size is asked with "Next wall" alone, and every wall it asks about can be seen.
- 1,982 pieces of text measured, light and dark, upright and sideways, also while sizes clash: none below the contrast
  limit (4.5 : 1, or 3 : 1 for large text) or below 13 px. Nothing cut at 130 % text size.
- No button smaller than 48 × 48 px to a finger, on three screen sizes.
- Speed on a processor slowed 4 times: A 6.5 ms per picture in the middle, slowest 5 % from 11.7 ms. B 14.7 ms, slowest
  5 % from 21.4 ms. A 60 Hz screen allows 16.7 ms, so B may drop a picture now and then on a slow phone.

### Defects found and fixed, most serious first
1. True sizes typed into a badly drawn room were refused (up to 7 % of T-shapes) or gave a wrong room without saying so
   (up to 25 % of Z-shapes, 13 % of L-shapes).
2. A wall typed as 12 ft became 10 ft and still showed as set, after an angled corner was added.
3. "Make flat" left a changed wall marked as measured.
4. B: in rooms with several short walls, some sizes were never asked (42 of 960), and some walls it asked about were
   hidden behind another wall.
5. The keypad could go dead in three ways: a swipe while typing, and Settings opened while typing (two forms).
6. When sizes clashed, the question did not show the size you had typed. In A, dragging a wall meanwhile could undo the
   drag.
7. A: only 23 of 40 shaky drawings came out right at first. Now 40 of 40.
8. A: the room could be pushed off the screen, and "Fit room" was hidden behind the keypad.
9. B: a second finger on the tape caused a script error.
10. B: a nook added next to a door showed a 4-inch strip instead of the wall.
11. The floor area was shown as a fact while sizes were guesses. It now says "About".
12. Smaller: weak contrast on "Next wall", touch areas of 42 px, Settings cut off sideways, an extra tap after each typed
    size in B, labels on top of each other.

### Not tested
- A real phone, a real child, any real person. **"Under 2 minutes" and "a 10-year-old can do it" are not proven.** My
  estimate is 45 to 90 seconds when the sizes are already known. Measuring with a tape comes on top.
- TalkBack, vibration, and Android's own back gesture.

### Weak points I know of
- A: the small arrows next to a number show which way the wall can be pulled. Someone could read them as the direction
  of the size.
- Angled corners are 45° only. Other angles, round walls and pillars in the middle of a room can't be made.
- A room is one shape. Several rooms at once were left out.

## 8. Where this differs from the older builder rules

From memory, because the owner asked me not to read them again. If a design is chosen, these need the owner's yes:
1. Older: select a wall before you can drag it. A: drag it straight away (undo is one tap).
2. Older: start from a ready rectangle. A: start from an empty page, with the box as a button.
3. Older: the view can be turned. New: it can't. In B the small plan turns with you.
4. Older: any angle. New: 45° corners only.
5. Older: ceiling height in the builder. New: a later step.

## 9. Open for the owner

🚩G🤷 **Which design goes on?**
1. **A (recommended).** Fewest touches, and an L-shape or any other shape is one stroke. In B an L-shape takes several
   steps. This comes from counting touches, not from watching people.
2. **B.** Best if feeling lost is the bigger worry: there is always one question on the screen.
3. **A for the shape, then B's walk along the walls for sizes, doors and windows.** Each does what it is best at. Costs a
   second view to learn and to maintain.
4. **Both in the app, the user picks at the start.** Costs one more choice on the first screen, and two builders to
   maintain.
5. Something else.

Other open items: changes to the requirements in section 1, and the five differences in section 8.

## 10. Running the checks

From `docs/builder-dds` (needs Node and Playwright with Chromium):

```
node build.mjs                      # builds dist/ and test/pages/
node --test test/core.test.cjs      # room rules
node test/journeys-draw.cjs         # A, 29 journeys (PART=1/2 and PART=2/2 run them in two halves)
node test/journeys-face.cjs         # B, 35 journeys
node test/reach.cjs                 # B: every size asked, every wall visible
node test/look.cjs                  # contrast, cut text, large text
node test/touch.cjs                 # touch size of every button
node test/poke.cjs draw 1 10 45     # random poking: page, first seed, sessions, pokes
node test/speed.cjs                 # time per picture; run it alone
```
