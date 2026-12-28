# Piano editor: what the builder should get

Owner's picks, Dec 28 2026: design 3, **Drag**. "Remove exact place, that unnecessary." "Piano should be in the right drop-down with doors and windows."
The mockup is the reference: `dist/piano-editor.html`, code in `src/`. Everything below is in it.
**Still open: which way of turning.** Build the one the owner picks, not all three.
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
- **No snapping of position, ever.** It follows the finger to a tenth of an inch, also beside a wall. A wall stops it.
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

**What all three new ways share:** it turns on the spot, about the middle of its area. A finger landing changes nothing. It is measured from where the turn began, so a wall pushes it off only as far as needed and turning back puts it back. One undo step. A cancelled touch puts it back. It never catches by itself; the phone gives a short buzz when it lies straight with a wall, and the line under the plan says how far off straight it is.

| Way | The hand | For | Against |
|---|---|---|---|
| **1 Slider** (our pick) | Thumb slides left or right on a strip under the plan. 100 px is 60°, for every size | The piano stays in view; same place, same speed each time; one hand | Not on the piano itself |
| 2 Ring | Finger goes round on a ring about the piano, anywhere on it | Direct: it turns as far as the finger goes | Covers part of the plan; close to a wall it lies over the numbers |
| 3 Two fingers | Twist on the plan | Nothing extra on screen | Shares two fingers with zoom; needs both hands; hidden |

- Ring: radius is the piano's farthest corner plus 22 px, at least 58 px; grab band 25 px each side; its centre stays put while turning.
- Two fingers: the first clear move decides, a twist of 0.1 radian or a spread of 14%. It never does both.
- ¼ turn stays with every way. Keyboard: arrows on the slider turn 1°, with Shift 15°.
- **Catch when straight** is a separate switch, off, because "snapping shouldn't be a thing". On, it holds within 3° of straight with a wall. A small study of two-finger turning found that holding at straight angles made lining up faster, so it may be worth a try.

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

Exact place (distances to walls, angle box), snapping, lid, bench, sound point, player's space, checks list, lock, notes on pianos. An open grand lid stands well above the case and would block more sound; the size used is with the lid closed.

## Checks to carry over

`test/core.test.cjs` (24 rules) and `test/touch.cjs` (28 touch journeys at 360 × 640, 412 × 760, 820 × 880 and 760 × 360): each size in from the list, cancel, no snapping, turning exact for each size, on the spot, beside walls and back, typed sizes, search, names inside the case, button sizes, no cut words, undo, unfolding, keyboard, and 180 random moves.
Update the builder's own inventory of controls with the list switch, the five pianos, the turning control, ¼ turn, Delete and Edit.
**Not tested:** a real phone, a real hand on the three ways of turning, the buzz, a screen reader.
