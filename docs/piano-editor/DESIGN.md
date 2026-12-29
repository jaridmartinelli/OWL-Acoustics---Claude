# Piano editor: what the builder should get

Owner's picks, Dec 28 2026: design 3, **Drag**. "Remove exact place, that unnecessary." "Piano should be in the right drop-down with doors and windows."
The mockup is the reference: `dist/piano-editor.html`, code in `src/`. Everything below is in it.
**Still open: which way of turning.** The owner tests five (Dec 29). Build the one they pick, not all five.
"Default" marks a choice of ours; the owner has not confirmed it.

## The list on the right

- One list, same place, look and touch rules as doors and windows. A button on top of it opens two choices: Doors & windows, Pianos. The choice is kept. A tap anywhere else shuts it.
- Pianos: Grand (Baby, Parlor, Concert), Upright (Console, Full size), each with its size under the name.
- Drag to the left to pull one in, or tap to add it in a free place clear of the doors. Letting go on the list, or a cancelled touch, adds nothing.
- Adding is one undo step. The view does not move.
- Room Lab E had its Add list under the plan (U-53); the builder thread moves it to the right first.

| Key | Name | Width | Length or depth | Height |
|---|---|---|---|---|
| baby | Baby grand | 4′ 11″ | 5′ 3″ | 3′ 4″ |
| parlor | Parlor grand | 4′ 11″ | 6′ 2″ | 3′ 4″ |
| concert | Concert grand | 5′ 2″ | 9′ 0″ | 3′ 4″ |
| console | Console upright | 4′ 10″ | 2′ 0″ | 3′ 6″ |
| full | Full-size upright | 5′ 0″ | 2′ 1″ | 4′ 0″ |

Sizes are ours, from the middle of each class (STUDY.md, section 4).

## On the plan

- Drawn to scale with its name: inside a grand where it clears the edge and the keys, beside an upright. Never cut by the outline.
- It follows the finger to a tenth of an inch, with a light catch only on the alignment lines below. A wall stops it. (Until Dec 28 the owner wanted no snapping; on Dec 29 they asked for the lines and for the snapping to be fixed.)
- A picked piano shows the box at the top left: name, size, Edit, and the sizes of its kind. Changing the size keeps the player's seat in place.
- Under the plan: the way to turn it, ¼ turn, Delete.
- One line says what is wrong, only when something is: It doesn't fit there. Too big for this room. Two pianos overlap. In the way of the door. The last one covers the door's swing and 2 ft of floor in front of any door or opening (default). A piano under a window is fine.
- Wall numbers, door names and the area step aside for a piano. A name whose door or window is behind a piano is left out if it has no clear place.

## Turning

**Why the first handle felt off** (measured on that version, Dec 28)

| Seen | Number |
|---|---|
| Same finger move, different turn: a small piano spins twice as fast | 1 cm turned the concert grand 38°, the parlor 48°, the baby 52°, an upright 76° |
| Grands turned about the middle of their box, not of the piano | 5½ to 8½ in off |
| Near a wall the piano slid away from under the finger | up to 32 px; over 12 px in 11% of tries with the concert grand |
| The handle jumped to another side after letting go | 3 to 10% of turns |

**What all five ways share:** it turns on the spot, about the middle of its area. It is measured from where the turn began, so a wall pushes it off only as far as needed and turning back puts it back. One undo step. A cancelled touch puts it back. The line under the plan says how far off straight it is.

| Way | The hand | For | Against |
|---|---|---|---|
| **1 Slider** (our pick) | Thumb slides on a strip under the plan. 100 px is 60°, for every size | One hand; the piano stays in view; same speed each time | Not on the piano itself |
| 2 Twist | Two fingers twist on the plan | Nothing extra on screen | Needs both hands; shares two fingers with zoom; the weakest in the test below |
| 3 Swipe | Two fingers slide left or right, 100 px is 60° | Best in the test below | Shares two fingers with zoom; has to be told once |
| 4 Buttons | Turn left, Turn right: a tap is 5°, holding keeps turning, slow first, up to 100° a second | Needs no gesture; one hand; works for people who can't drag | Slower for big turns, though ¼ turn helps |
| 5 Point | Touch the floor where the player sits; the keys look there. Drag to sweep | One touch does the whole turn; direct | While a piano is picked, one finger on the floor turns it instead of moving the view |

- Twist and Swipe: the first clear move decides (0.1 radian, or 10 px sideways, or a spread of 14% for zoom). It never does both.
- Buttons: quick taps within 1.2 seconds are one undo step.
- ¼ turn stays with every way. Keyboard: arrows on the slider turn 1°, with Shift 15°.
- The ring of Dec 28 is out; it is kept in `other-designs/round3-with-ring`.

**Numbers behind it.** No builder app publishes what its users prefer, and no study found compares a slider with two fingers.

| Fact | Source |
|---|---|
| Turning a thing on screen, 80 people, phone and tablet: twist 81% success, 3.19 s, satisfaction 2.32; two fingers sliding 97%, 2.28 s, 1.41 (1 is best of 7). No significance test given | Fiorino, Collotta, Ferrero, 2019, jowua.com |
| 49% of people seen touching a phone held it in one hand, 36% cradled it, 15% used two (780 people, 2013) | uxmatters.com, Hoober |
| Phone help pages: IKEA a slider; Planner 5D a handle, on Android and iOS; magicplan a curved arrow; Live Home 3D hold with one finger and turn with a second | their help pages |

## Alignment lines

Owner, Dec 29: "extremely light alignment lines when the piano is in locations that warrent it … when the piano is in the center of the room exactly, when it's lined up vertically, horizontally, or acoustical geometry … They should only be discoverable through turning the piano, don't add any button."

- **When:** only while a finger moves or turns a piano, then they fade within about two seconds. Nothing at rest, no button, no setting. We read "turning" as handling it, so moving shows them too (default).
- **Look:** 1 px, dashed, under half strength, below the piano. The line under the plan says in words what it is.
- **Catch:** 6 px while moving, 2.5° while turning. Pulling on lets go. A short buzz on a new line. Two crossing lines can catch together. This replaces the "Catch when straight" switch.
- **All worked out from the room's own walls**, so they move when the room changes. Only walls that face each other count; a slanted wall gets none.

| Line | Where | Whose rule |
|---|---|---|
| Middle | Equal gaps to two facing walls. Both: Center of the room | Plain alignment |
| Straight | In line with a wall | Plain alignment |
| Player's ears | 38% along the room's longer way, from either end. Ears are taken 20 in behind the front of the keys | **Our inference, not a piano rule.** Wes Lachot's 38% rule, on realtraps.com, is for someone listening to loudspeakers; that page never mentions a pianist. We carry it over because the reason behind it is the room's own bass, which reaches a player's ears too. No source we read says so for pianos. A seated player's ears are about 32 in from the panel (Univ. of Udine); 20 in from the keys is our estimate from that |
| Upright | Back within 14 in of a short wall, its middle 1/5 or 1/3 along that wall | Lewis Lipnick, acoustical consultant, pianobuyer.com |
| Grand | Straight side across a square corner at 45°, moved out 1/5 or 1/3 of the way to the opposite corner. The article does not say which point of the piano to measure from; we use the straight side (default) | The same |

**Does the best spot depend on the room's size?** Yes. Every rule above is a fraction of the walls, because the low notes a room favors depend on the distance between its walls. The usual names are *room modes* (or standing waves).
We also ran a simple calculation (`test/coupled.py` in the project folder: stiff walls, four rooms, 27 to 185 Hz, player and piano moving together). An upright 1/5 along the short wall was among the best 10% of places in the three rooms where it fits; 1/3 was average or a little worse; the middle of the short wall was among the worst 16%. The exact center of the room was average to poor for a grand. This is our own estimate, not a measurement.

**Experts do not agree on everything:** acousticfields.com puts a studio grand in the center of the room, away from the walls. All of them call their spot a place to start and then listen. The words on screen say "good spot", never "best". Left out: other loudspeaker rules (golden ratio, stereo triangle), because they are not about a piano. The 38% line is the one loudspeaker rule kept, as our inference (see the table). Also left out: and ceiling height, which this plan does not know.

## Edit: the settings menu

1. **Find my exact piano:** maker, model, serial number, nickname or size. A serial number gives the year, never the size, so it then asks for a size.
2. **Three sizes**, feet and inches in separate boxes that never change each other. Each has its picture, drawn from the piano that is picked, with an arrow from where to where. The one being typed lights up and stays above the keys; on a phone held sideways the keys sit beside it.

| Piano | Row | Words | Where it comes from |
|---|---|---|---|
| Grand | Length | From the front of the keyboard to the tip of the tail | Yamaha: from the front edge of the keyboard to the end of the lid. Piano Buyer: keyboard end to tail, lid closed |
| Upright | Depth | From the front of the keyboard to the back | Makers list depth without defining it; this is the usual reading (inferred) |
| Both | Width | Across the keyboard, side to side | Same (inferred) |
| Both | Height | From the floor to the top, lid closed | Uprights: floor to top (Piano Buyer, Blue Book). Grands: makers don't say whether the lid is closed; listed heights near 40 in only fit a closed lid (inferred) |

Limits: width 2′ 6″ to 8′ 4″, length or depth 6″ to 10′ 10″, height 3″ to 7′ 6″.

## Left out on purpose

Exact place (distances to walls, angle box), lid, bench, sound point, player's space, checks list, lock, notes on pianos. An open grand lid stands well above the case and would block more sound; the size used is with the lid closed.

## Checks to carry over

`test/core.test.cjs` (24 rules), `test/guides.test.cjs` (9 rules for the lines) and `test/touch.cjs` (touch journeys at 360 × 640, 412 × 760, 820 × 880 and 760 × 360): each size in from the list, cancel, each of the five ways, on the spot, beside walls and back, every alignment line, the catch and letting go, nothing at rest, typed sizes, search, names inside the case, button sizes, no cut words, undo, unfolding, keyboard, and 225 random moves.
Update the builder's own inventory of controls with the list switch, the five pianos, the turning control, ¼ turn, Delete and Edit.
**Not tested:** a real phone, a real hand on the five ways of turning, the lines against a measured room, the buzz, a screen reader.
