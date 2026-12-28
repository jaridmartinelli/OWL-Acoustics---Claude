# Ceiling types for Room Lab E: design (mockup only, Dec 28 2026)

Status: proposal. Nothing here is built into the builder. The owner decides after trying the page.

## What was asked
Owner, Dec 28: "User is asking for different ceiling types. We need to find a way to do that. They were specifically asking about sloped ceilings for attics and viking shafts? Whatever that is."

The review: Google Play, Floor Plan Creator, Matias Andreatta, 5 stars, Oct 12 2026: "add sloped ceilings if possible (for attics and viking shafts)". Floor Plan Creator has no sloped room ceilings; it has a lowered ceiling (3.3.4) and a slope on single walls and boxes.

**"Viking shafts" is a guess.** No building term by that name turned up. Best fit: *skylight shafts*, the tunnel from the ceiling up to a roof window. Second reading: "Viking shacks", A-frame huts whose roof reaches the floor. The mockup draws both.

## FA: types

| Type | Verdict | Why |
|---|---|---|
| Flat | keep | default for most rooms |
| One slope | keep | lofts, lean-tos |
| Peak | keep | cathedral ceilings; with walls of 0 it is an A-frame |
| Attic | keep, renamed | the Android app calls it "vault with flat center"; people call it an attic |
| Steps | keep, extended | 1 to 3 steps, straight or slanted; the Android app allows only 1. The owner's own room steps up twice |
| Arch | keep | round or oval |
| Other | keep | a note; no drawing |
| Skylight shaft | **add** | asked for in the review (guess) and in magicplan's 300-vote request |
| Dormer | **add** | attics need it for windows; same magicplan request |
| Lower part, Beams | keep | in the Android app as details |
| Coffer | left out for now | nobody asked; it stays in the Android app |

Asked for elsewhere: magicplan's request "sloped, vaulted, tray, dormers, skylights" has 300 votes and is only planned. RoomSketcher lets you type a height per wall end, shows no slope on the 2D plan, and has no dormers.

## What to measure with a tape

| Type | Measure |
|---|---|
| Flat | floor to ceiling |
| One slope | height at the low wall, height at the high wall |
| Peak | height at each wall, floor to peak, wall to the peak along the floor. No reach? Type the length of the slope instead |
| Attic | height of each low wall, floor to the flat part, wall to the flat part, width of the flat part. Or the length of a slope |
| Steps | floor to each level; how far each level comes in from the one before |
| Arch | height at the side, height in the middle |
| Skylight shaft | how deep it goes up, its two widths, where it sits |
| Dormer | its width and the height of its flat ceiling |
| Lower part | its height above the floor, its two widths |
| Beams | how far they hang down, how thick, how many |

A size that was not typed is marked "guess" until it is typed. The two sides are never assumed equal; "Make B the same as A" is a button.

## How it works
1. **Pick**: Ceiling opens a row of types, each a small drawing with its name. A type keeps its own sizes when another is tried.
2. **See**: Top, Side and 3D. The plan shows the ridge and edges, and two lines: 5′ (floor below it does not count as living space under US rule IRC R305.1) and 7′.
3. **Size**: tap a name in the row of sizes; it opens in the fixed box at the top left with feet and inches apart. Numbers on the drawing are not buttons.
4. **Move**: pick a part, drag its handle. One finger elsewhere pans, two fingers zoom. Drops keep the zoom.
5. **Turn** moves the A side to the next wall, slanted walls included.
6. **Doors and windows**: one that is taller than the ceiling above it turns red, and a bar offers "Move it" or "Cut to fit". Nothing is moved without a press.
7. **Wall heights** come from the ceiling. There is no second wall height to keep in step.

## What the app's sound tools can use today (read in the Android code, not run)

| | Reflections | Room modes |
|---|---|---|
| Flat, 4 square walls, no add-ons | yes | yes |
| Slope, Peak, Attic, straight Steps | yes | no |
| Slanted steps | flat parts only | no |
| Arch, Other | no | no |
| Any add-on | the add-on itself is skipped | no |

Found while reading: in `CeilingGeometry.kt` a round arch that rises more than half its span gets wrong heights at the walls. The mockup limits the rise instead. Not fixed; not run on a device.

## Found by JM and fixed
- Number keys closed after one key. Cause: a redrawn key no longer counted as part of the keypad. A test now types several keys in a row at every screen size.
- Dropping a handle could shrink the drawing when a warning bar appeared. The warning now sits where the size box opens, and a drop never changes the zoom.
- A picked number outside the room was dark on dark. A contrast check now runs on every number in every picture.
- The second slope length of a peak was refused with a wrong limit. A test now types back every size of every type in every room.
- Turning an even ceiling left its two sides ⅛″ apart. A test now turns every type in every room.
- Handles of slanted steps floated beside the ceiling.
- Looking at a guess and leaving marked it as measured. Only OK does now.
- The plan did not say how high the ceiling is. It now shows the height at the walls and at each level.

Left as is: the side view does not cut through an add-on unless that add-on is picked.

## Acceptance checks
`test/core.test.cjs` checks the shapes and sizes. `test/touch.cjs` does the journeys with real touch events in Chromium at four screen sizes. `test/shots.cjs` draws every type in every view and looks for overlapping, cut-off and off-screen text. None of this is a real phone.
