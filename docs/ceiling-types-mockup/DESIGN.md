# Ceiling types for Room Lab E: design (mockup only, Dec 28 2026)

Status: approved by the owner Dec 30 2026, with about 7 more types added (below). Not in the builder yet; see BUILD_NOTE.md.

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
| Coffer | left out on Dec 28, **added Dec 30** as Coffered | see below |

Asked for elsewhere: magicplan's request "sloped, vaulted, tray, dormers, skylights" has 300 votes and is only planned. RoomSketcher lets you type a height per wall end, shows no slope on the 2D plan, and has no dormers.

## Dec 30: seven more
Owner: "Need more ceiling types, add maybe 7 more starting with most common that we don't already have in usa homes. You can approve that and move forward once you find the 7 additional."

**No public source counts US ceilings by shape.** What can be counted:

| Count | Number | Source |
|---|---|---|
| US homes with any ceiling over 8 ft | 55.18 of 123.53 million (45%) | EIA home energy survey 2020, table HC2.1 |
| Homes with a finished basement / finished attic | 21.71 / 7.68 million | same |
| New homes with a two-story foyer, 2025 | 25.6% | Census Survey of Construction, tabulated by NAHB |
| US living room photos on Houzz by ceiling label | vaulted 10,421; exposed beam 7,772; coffered 3,518; tray 2,479 | Houzz filter, a photo count and not a home count |
| Bedrooms, same labels | vaulted 6,017; tray 3,147; exposed beam 2,387; coffered 1,106 | same |

The rest is opinion: which types US home guides list (Bob Vila, Angi, Bankrate, MasterClass, NewHomeSource) and which apps draw them. Reddit was not read: the owner's Chrome is not connected.

| # | Added | Why it made the list | How sure |
|---|---|---|---|
| 1 | Coffered | 3,518 labelled living rooms on Houzz, more than tray; in all five guides | count of photos |
| 2 | Two-story | 25.6% of new homes have a two-story foyer; this draws a room where only part is open above. A foyer that is high all over is Flat | count, but of foyers |
| 3 | Four slopes (hip) | the vault under a hip roof; drawn by RoomSketch3D ("Pyramid") and IMSI ("Hip") | opinion |
| 4 | Cove | in four of the five guides; common in plastered homes before the mid-1930s (JLC) | opinion |
| 5 | Barn (gambrel) | upstairs in Dutch Colonials, popular in the 1920s and 30s, and barn-style homes | opinion |
| 6 | Split slope | 1970s and 80s shed-style homes; also draws a butterfly roof | opinion |
| 7 | Dome | in three of the guides, mostly for foyers; likely the rarest of the seven | opinion |

**Not counted as new, because we have the shape.** The common name now stands on the tile: tray = Steps, vaulted, cathedral and A-frame = Peak, shed = One slope, barrel = Arch, drop tile = Flat, soffit or bulkhead = Lower part, beamed = Beams. A room with one sloped side = Attic with the flat part dragged to the wall.

**Left out:** groin vault (MasterClass: "aren't common in home design"); tongue and groove, tin, popcorn (finishes, not shapes).

**Simple first view:** Flat, One slope, Peak, Attic, Steps, Coffered, then More with the other eight.

| New type | Measure |
|---|---|
| Coffered | floor to the beams, beam to panel, width of a beam, how many panels each way |
| Two-story | height of each part, wall to the step |
| Four slopes | wall height, floor to the top, how far a slope comes in, or its length |
| Cove | floor to the flat part, how far the curve comes in |
| Barn | wall height, floor to the bend, wall to the bend, floor to the peak |
| Split slope | both wall heights, where each slope ends, wall to the split |
| Dome | ceiling height, width across, depth |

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
| Coffered | the beams, not the panels | no |
| Two-story, Four slopes, Cove, Barn, Split slope, Dome | no: the Android app has no such shapes | no |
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

Dec 30: 20 rule tests, 23 touch journeys at 360, 414, 650 and 840 wide, and a WCAG 2.1 AA contrast check (words 4.5 to 1, drawing lines 3 to 1) on every screen the tests look at, light and dark.

Sources: https://www.eia.gov/consumption/residential/data/2020/hc/pdf/HC%202.1.pdf · https://eyeonhousing.org/2026/10/two-story-foyer-share-edges-up-in-2025/ · https://www.houzz.com/photos/coffered-ceiling-living-room-ideas-phbr1-bp~t_718~a_3405-20861 · https://www.bobvila.com/articles/types-of-ceilings/ · https://angi.com/articles/6-ceiling-designs-dress-any-room.htm · https://bankrate.com/homeownership/ceiling-types-styles-and-costs · https://www.masterclass.com/articles/types-of-ceilings-explained · https://www.newhomesource.com/learn/choosing-bedroom-ceiling/ · https://www.jlconline.com/how-to/interiors/easier-coved-ceilings_o · https://roomsketch3d.com/help/building-your-floor-plan/vaulted-ceilings · https://en.wikipedia.org/wiki/Shed_style · https://landscape.uvm.edu/landscape_new/dating/residential_architecture/dutch.php
