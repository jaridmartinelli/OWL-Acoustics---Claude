# Doors and windows: what the builder should get

Owner's pick, Dec 28 2026: the menu **as in their Floor Plan Creator shots** (not the shorter one). The mockup is the reference: `dist/index.html`, code in `src/`.
Everything below is in the mockup. "Default" marks a choice of ours that the owner was told about and did not change; "guess" was not confirmed.

## The 12 types

| Type | Width | Height | Bottom | Opens | Menu rows, in order | Round handle sits at | Pulling it changes |
|---|---|---|---|---|---|---|---|
| Door | 2′ 7½″ | 6′ 6¾″ | 0″ | outside | top, up, ht, split, style, closed3d, color, blocks, tag, note, show | Tip of the open door | side and end |
| Window | 2′ 11½″ | 3′ 3½″ | 3′ 3¼″ | - | top, up, ht, handle, sillIn, sillD, sillOut, color, blocks, tag, note, show | none | - |
| Opening | 2′ 7½″ | 6′ 6¾″ | 0″ | - | top, up, ht, arch, color, blocks, tag, note, show | none | - |
| Double door | 4′ 11″ | 6′ 6¾″ | 0″ | outside | top, up, ht, split, style, closed3d, color, blocks, tag, note, show | Tip of one door | side |
| Garage door | 8′ 2½″ | 6′ 6¾″ | 0″ | inside | top, up, ht, closed3d, color, blocks, tag, note, show | Middle of the far dashed edge | side |
| Roller door | 8′ 2½″ | 6′ 6¾″ | 0″ | inside | top, up, ht, closed3d, color, blocks, tag, note, show | Motor end of the drum | side and end |
| Sliding door | 2′ 7½″ | 6′ 6¾″ | 0″ | inside | top, up, ht, style, closed3d, color, blocks, tag, note, show | Middle of the panels | side |
| Barn door | 2′ 7½″ | 6′ 6¾″ | 0″ | inside | top, up, ht, style, closed3d, color, blocks, tag, note, show | Far end of the track | side and end |
| Folding door | 2′ 7½″ | 6′ 6¾″ | 0″ | outside | top, up, ht, style, closed3d, color, blocks, tag, note, show | The fold | side and end |
| Double folding door | 2′ 7½″ | 6′ 6¾″ | 0″ | outside | top, up, ht, style, closed3d, color, blocks, tag, note, show | One of the folds | side |
| Pocket door | 2′ 7½″ | 6′ 6¾″ | 0″ | inside | top, up, ht, style, closed3d, color, blocks, tag, note, show | Far end of the pocket | end |
| Double pocket door | 2′ 7½″ | 6′ 6¾″ | 0″ | - | top, up, ht, style, closed3d, color, blocks, tag, note, show | none | - |

Sizes are the ones in the owner's shots (metric defaults of Floor Plan Creator). US sizes, like a 32 in door, were suggested, not chosen.

## Menu rows

| Key | Words on screen | Control |
|---|---|---|
| top | Vertical position (top) | feet box, inches box |
| up | Vertical position (bottom) | feet box, inches box |
| ht | Height | feet box, inches box |
| split | Leaf split | percent, 10 to 90. On a single door it has no effect, and says so |
| style | Style | Solid door, French door |
| closed3d | Closed in 3D | tick |
| handle | Handle | None, Left, Right, Bottom, Top |
| sillIn | Sill inside | When 1 ft 4 in to 4 ft 11 in above floor, Always, No |
| sillD | Sill depth | feet box, inches box |
| sillOut | Sill outside | tick, on |
| arch | Arch | tick |
| color | Opening color in 3D | Half interior half exterior, Same as interior, Same as exterior |
| blocks | Blocks "Visibility region" object | tick |
| tag | Tag | text, 24 letters |
| note | Note | text, 40 letters, counter, "Show on chart" tick (owner's rule of Dec 28) |
| show | Show Measurement | tick, off for doors and windows (default) |

- OK keeps, Cancel and a tap outside drop the changes. Width is not in the menu: it is in the box at the top left, with height.
- Changing feet never changes the inches or their fraction, and the other way round. 12 inches or more roll into feet on OK.
- Bottom + height = top, always. Changing top or bottom changes the height; changing the height moves the top. Nothing above the ceiling, nothing crossing.
- Guess: Double pocket's rows. Its menu was never opened in Floor Plan Creator; it copies Pocket.

## Held, then let go

- **Held:** plain colors, no outline, no handles, wall lines faded, the name beside the piece, the box hidden, live numbers on that wall, outside numbers stay. A dashed line only while its middle or an edge lines up with the wall's middle or with a piece on another wall. No undo step yet.
- **Let go:** blue with an outline, handles, width in the badge, the box at the top left, tools Turn, Copy, Position, Size, Delete, one undo step.
- The view never moves by itself. Letting go on the list, the buttons or off the screen cancels.
- It goes to the nearest wall. Too wide for the gap: it is made narrower and says so (default). It never lies on another piece.
- Other numbers stay when a piece is picked (default, as in the shots). The mockup's switch hides them.

## Doors that swing outward (owner, Dec 28 10:24 UTC)

"Make doors that swing outward show using a very very subtle underlay, this should get rid of the swing line unless the actual door is selected."

- **Not picked** (Door and Double, opening outside): no swing line. The swing area is a flat fill under every number, with no gap behind the number that lies on it (that number's backing goes under the fill): light `rgb(106 116 130 / .06)`, dark `rgb(152 163 177 / .07)`. The open door itself is a 1.8 px line: light `rgb(106 116 130 / .34)`, dark `rgb(152 163 177 / .34)`.
- **Held or picked:** as before, with the swing line and full colors.
- Doors that swing into the room keep their swing line (ours; the owner spoke of outward ones only). The list's icons keep it too, so each symbol stays easy to tell.
- A number's backing takes the color of what it lies on: the floor's color inside the room (corner angles too), the canvas color outside. Otherwise it shows as a patch.
- Outside numbers may lie over the faint area. They only slide to miss the open door's own line.

## Handles

- Arrows at both ends on every type: they change the width, and the other end stays put. At least 72 px apart, so the middle stays free for moving the piece.
- The round handle: what pulling it does is a guess (flip the side, swap the end). It never lies under the box, the list or another handle.
- While one is pulled, only that one shows.

## Sound: open point

This menu has no row for what a door is made of. "Closed in 3D" is the only row about open or closed, and Opening and Window lack it. The Android sound code treats every door and window as a hole, whatever its state (`Acoustics.kt`, APERTURE).

## Checks to carry over

`test/touch.cjs`: every type on every wall held and let go, ends pulled, turned, moved to another wall, slanted and short walls, misses, typed sizes, every menu row above the keys, locks, notes, undo and redo, 250 random fingers.
