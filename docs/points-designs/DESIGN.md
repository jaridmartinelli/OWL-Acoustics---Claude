# Five ways to add and delete points (mockup)

Owner, 2026-12-29: "I don't like the make one wall, it's not intuitive. Show me 5 ways how to add and delete points and let's choose one".
Mockup only. Room Lab E (docs/builder-dds) is unchanged. The page is Room Lab E's own code at commit 5c671f8 with hooks (build.mjs) plus src/ways.js and src/points.css, so everything around the points is the real builder. "Today" is the control: test/today.cjs finds 0 different pixels against the builder in 9 states, light and dark.

## Picked: 1 Button, with a small line instead of the dot (2026-12-30)

Owner: "I like just a delete button but the point should not be so prominent when it's not selected. The dot doesn't need to be huge, it just needs something to show that part is seperate. A little line would be done, just make sure the halfway mark stays looking the same and the new mark is different and not confused it."

What that settles for the builder:

- Way 1, Button, as described below: Add point, Delete point.
- A point that is not picked shows as a small line, not a dot. It still shows all the time, and it still shows only on points someone added, never on corners of the room.
- The halfway mark keeps its look exactly. The new line must not be mistaken for it, also where the two stand close together.
- The exact look of the line is settled in the builder, not here.

Open reading: "just a delete button" can also mean that a picked point shows Delete point alone, without the dimmed Add point beside it, as this mockup has it.

What changes with the line: the words. "Tap a dot first" and the help text say dot; they need the new mark's name. Numbers must keep off the line as they keep off the dot (dots in src/ways.js), and the line needs 3:1 against the floor, the wall and the paper (WCAG 2.1, 1.4.11).

This mockup still shows the dot. It is the record of what was tried and is not updated.

## The five

| | Add | Delete | Taps to add / delete | Weak spot |
|---|---|---|---|---|
| Today | Tap a wall, Split | Tap the wall or the point, Make one wall | 2 / 2, but the point lands in the middle and needs a pull to its place; Make one wall takes out every point on that wall | Three names for one thing (Corner, Split, Make one wall); no mark on the point |
| 1 Button | Tap the wall where you want it (a ring marks the spot), press Add point | Tap the dot, press Delete point | 2 / 2 | Your eyes go from the plan to the buttons |
| 2 Plus | Tap a wall, tap a + on it (or pull the +) | Tap the wall or the dot, tap its × | 2 / 2 | Fixed spots, so a second move to the exact place; short walls get crowded |
| 3 Drag | Drag Point onto a wall (tapping it: middle of the wall) | Drag the dot to the bin (or tap the dot, tap the bin) | 1 drag / 1 drag, or 2 taps / 2 taps | Needs a steady drag; the tap route lands in the middle |
| 4 Bar | Tap a wall, tap its large copy under the plan | Tap the wall, tap × under the knob | 2 / 2 | A second drawing of the same wall to understand |
| 5 Tool | Press Add point, then tap any walls | Press Delete point, then tap any dots | 2, then 1 each / 2, then 1 each | You can forget the tool is on; two buttons always lie over the plan |

Recommended: 1. The two buttons are always in the same two places, the point lands where you touched, a picked wall gets only a ring, it is what Floor Plan Creator does (Corner, Delete), both actions are real buttons, and dragging Add point onto a wall still works (asked for on Dec 28).

## Rules, the same in all five

- One word: point. A dot = a point you added. It shows all the time; corners of the room have no dot. A handle on a point keeps the dot in its middle.
- Where it lands: where you touched. The middle catches within 10 px; otherwise a round size (whole feet when zoomed out, inches when zoomed in). Never in a door or window: beside it.
- Typed sizes: the whole wall keeps its length. If it was typed, the point remembers that and gives it back when it is deleted: add then delete leaves the room exactly as it was. Typing one part slides the point; the room keeps its size.
- Doors, windows and notes stay where they are when a point is added, slid or deleted.
- Delete takes out that one point. In a straight wall the shape does not change. A point that was pulled out: the wall goes straight between its neighbors. A piece that was pulled out as a step goes back.
- A real corner is not a point: its button says Delete corner and works only where it works today. A plain wall gets Delete wall only where that works.
- Fewest: three walls ("A room needs at least three walls.").
- Undo: one step for each add or delete, also when a + is pulled out in one go.
- Accidents: the first touch on a point never deletes; a second press within 0.45 s does nothing; add and delete sit in different places; an interrupted touch changes nothing.
- No route needs a drag, a long press or a double tap.

## For the builder, whichever is picked

- Take over from src/ways.js: isPoint, land, split, drop, restore, moved, size, fields, the dot.
- Today, pressing Split twice adds a point and takes it out again, because Make one wall appears under the finger.
- Today, typing the size of one part changes the size of the room (319 becomes 276 in the test room) instead of sliding the point.
- Today, a picked point shows "Angle of this corner 180°"; here the box shows the left and the right part.
- 4: a point that was pulled out has no bar; it gets Make square, Slant and Delete point.

## Tests

`bash test/run.sh [width height] [dark]` (journeys by real touch events), `node test/today.cjs`, `node test/rules.cjs` (random rooms), `node test/monkey.cjs` (random fingers), `node test/cancel.cjs` (interruptions), `node test/contrast.cjs`. Chromium needed; see docs/builder-dds/test/hand.cjs. Results: STUDY.md.
