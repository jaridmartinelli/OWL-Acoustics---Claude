# Piano editor: what the builder should get

Owner's picks, Dec 28 2026: design 3, **Drag**. "Remove exact place, that unnecessary." "Piano should be in the right drop-down with doors and windows."
The mockup is the reference: `dist/piano-editor.html`, code in `src/`. Everything below is in it.
**Turning is one bar under the room** (owner, Dec 29): after testing five ways, "I really like the buttons"; the slider "needs to be in a different spot"; "combines them into one uniform way"; then, shown two places for it, "Under the room". Nothing is left open; the mockup shows exactly this and no switch.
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
- The turning bar, over the plan. ¼ turn and Delete under it.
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

### The bar

An arrow, a ruler, an arrow, in one frame. One finger does everything.

| The finger | What happens |
|---|---|
| Taps an arrow | Goes to the next mark on the ruler: about 5°, always a round number, and always lands exactly straight on the way past. The ruler rolls one mark |
| Holds an arrow | After 0.32 s it keeps turning, slow first, up to 100° a second |
| Slides sideways, anywhere on the bar, arrows too | The piano turns with the thumb: 100 px is 60°, for every size, and it goes on past the ends of the bar |
| Holds an arrow, then slides 22 px | The slide carries on from where the piano is, no jump |
| Taps the ruler | Nothing turns; one line says: Slide this to turn it, or tap an arrow |
| Slides up off an arrow and lets go | Nothing: a changed mind |

Why it reads as one thing: the right arrow and a slide to the right turn the same way, an arrow's step is one mark of the slider's own ruler, and the ruler rolls for both. A person who only taps and a person who only slides each find what they expect, and neither has to learn the other.

- **Marks:** a short one every 5°, a tall one where the piano is straight with a wall. A short mark closer than 2.5° to a tall one is left out. The next mark is never closer than 2.55°, so no tap is too small to see.
- **Letting go:** if the thumb rested (2 px) and then rolled up to 8 px as it lifted, the resting place counts. Lightroom's phone users report its slider jumping on release.
- **Slack:** the ruler starts after 3 px, an arrow turns into a slide after 8 px.
- It turns on the spot, about the middle of its area, measured from where the turn began, so a wall pushes it off only as far as needed and turning back puts it back. One undo step for a slide or a hold; quick taps within 1.2 s are one step. A cancelled touch puts it back. A second finger changes nothing.
- Two fingers on the room only ever zoom.
- Keyboard: arrows on the ruler turn 1°, with Shift 15°. The two arrows are plain buttons for a screen reader.

### Where it sits

Under the room, the owner's pick. Always the same place, close to the room, clear of the phone's own swipe-up strip at the bottom edge, and with no Delete beside it. The cost: the room is drawn a little smaller on a small phone.

- 60 px high, 8 px over the plan's bottom edge, as wide as the plan without the list, 400 px at most. It lies over the plan, whose bottom 76 px are always kept free for it, so picking a piano moves nothing. It shows only while a piano is picked, stays while the piano is dragged, and is away while a new one is carried in. On a phone on its side it stands under the box at the left.
- **The message bubble over the bar is settled, look and place** (owner, Dec 29, with a picture from their phone of "Good spot for the player's ears" over the bar: "I like the note thing and placement"). We take "the note thing" to mean this bubble. Keep it exactly: as wide as its words need, up to the bar's width, 6 px over the bar, 15 px semi-bold, two lines at most, amber words for a warning. It shows while turning and for 1.5 s after, because the hand hides the line below, and that line is empty meanwhile.
- A number that would show only in part behind the bar is left out while it is there.
- Not in the box at the top left: a thumb can't reach it, and a hand up there covers the room.

**Seen elsewhere** (read Dec 29): Spoak's phone app has 15° left and right buttons and a slider for any angle (help.spoak.com). IKEA Kreativ's phone app has a slider in the piece's panel (ikea.com). Smashing Magazine's slider guide suggests a step button at each end of a slider, and labels over the track, where the finger doesn't cover them. Android keeps the swipe at the bottom edge for itself and apps can't switch that off (developer.android.com). No study found tests a joined bar like this one; that it feels like one thing is our judgment until the owner has tried it.

**Out:** Twist, Swipe, Point and the two separate controls. The page with all five is kept in `other-designs/round4-five-ways`, the one with both places for the bar in `other-designs/round5-two-spots`.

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

**Experts do not agree on everything:** acousticfields.com puts a studio grand in the center of the room, away from the walls. All of them call their spot a place to start and then listen. The words on screen say "good spot", never "best". Left out: other loudspeaker rules (golden ratio, stereo triangle), because they are not about a piano. The 38% line is the one loudspeaker rule kept, as our inference (see the table). Also left out: ceiling height, which this plan does not know.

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

## Fitting it into Room Lab E

Read from the builder's own list of actions (U-58, Dec 30). The mockup has none of these, so each needs its own check there. All are defaults of ours, for the builder to weigh.

| In the builder | What a piano needs |
|---|---|
| The list on the right has one heading today | It becomes the drop-down: Doors & windows, Pianos |
| Saved room, Start over, undo | Pianos are saved with their floor, cleared with it, and every change is one undo step. A room saved before pianos existed still opens |
| Sizes in ft + in, cm or m | List, box, settings and the search follow the unit |
| 3D view and Save video | The piano stands in both, at its size and angle, lid closed |
| Export drawing, Share as words | Both name the piano, its size and where it stands. (Notes were found missing from both on Dec 29, so check these first) |
| Pulling a wall, a typed size, a new shape | The piano stays where it is. If the room no longer holds it, it turns red with "It doesn't fit there"; it is never moved or deleted unasked |
| Raised and sunken floors | The piano stands on the floor under its middle; across an edge it says it doesn't fit |
| Door swing | "In the way of the door" uses the door's own side and swing |
| Pinch as a second finger during a drag | Still zooms from a dragged piano; not while a finger is on the bar |
| No locks anywhere (U-57) | None on pianos |
| Buttons under the plan can be swiped away | The bar stays, since it belongs to the piano, not to the buttons |
| Inventory check | List switch, five pianos, bar (tap, hold, slide), ¼ turn, Delete, Edit |

The bar and the size box must both stay clear of the picked piano and the wall numbers with the builder's own font and spacing: compare with `pictures-round6`.

## Left out on purpose

Exact place (distances to walls, angle box), lid, bench, sound point, player's space, checks list, lock, notes on pianos. An open grand lid stands well above the case and would block more sound; the size used is with the lid closed.

## Checks to carry over

`test/core.test.cjs` (24 rules), `test/guides.test.cjs` (9 rules for the lines) and `test/touch.cjs` (touch journeys at 360 × 640, 412 × 760, 820 × 880 and 760 × 360): each size in from the list, cancel, the bar (tap, hold, slide, hold then slide, roll on lifting, second finger, changed mind), on the spot, beside walls and back, every alignment line, the catch and letting go, nothing at rest, typed sizes, search, names inside the case, button sizes, no cut words, undo, unfolding, keyboard, contrast of every word, light and dark, and 180 random moves.

**Contrast:** the owner's standard since Dec 29 is WCAG 2.1, 1.4.3, level AA: 4.5 to 1 for words, 3 to 1 for large ones. The check measures every word on the page. It found one miss, the faint words in the dark search box (3.68), now fixed. The arrows and ruler marks are held to 3 to 1 as well.
**Not tested:** a full run on a real phone (the owner has used the mockup on theirs, and their picture matches ours), the lines against a measured room, the buzz, a screen reader.
