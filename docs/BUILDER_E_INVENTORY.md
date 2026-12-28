# Room Lab E: every action and how a phone user reaches it (default layout, tap to edit)

Source of truth: INVENTORY in test/inventory-lab.cjs (CI job inventory). Update it with every change; the check fails on any action of act() left out, on any control tap to edit loses against the layout with buttons in 19 states, and on any [proved] route that does not work.

| Action | How to reach it |
|---|---|
| undo | tile: undo row |
| redo | tile: undo row |
| tab | tile: the groups (Shape, Add, View, Snap, More) |
| done | tap an empty spot (U-29) [proved] |
| walk | removed by the owner (U-29: "including the other options for editing when I can just tap what I want to edit") |
| type | tap the number, or the picked thing again (U-29) [proved] |
| fix | tap the number on the plan [proved] |
| mag | tile: Snap group |
| free | tile: the offer that shows when a held wall is pulled |
| thumb | tile: Settings |
| relearn | tile: Settings |
| see | tile: View group in 3D |
| pen | tile: Shape > Draw it |
| close | tile: Close the room, while drawing |
| penback | undo while drawing |
| main | removed by the owner (U-29: "[Type the wall left] button is unnecessary") |
| alt | removed with the next-step button (U-29) |
| keep | tile: Keep it as it was, after a clash |
| sink | tile: picked raised or sunken floor |
| del | tile: Delete on anything picked |
| split | tile: Split on a picked wall (U-42); also drag Shape > Corner onto a wall [proved] |
| cut | tile: Slant on a picked corner (U-42); also drag Shape > Slant [proved] |
| square | tile: Make square on a picked corner that is not square |
| alone | tile: Move alone on a picked square corner |
| flip | tile: Turn on a picked door |
| lock | a typed size holds by itself (U-29) [proved]; pulling it offers to unlock |
| pin | a typed place holds by itself (U-29) [proved] |
| face | tap a wall in the large 3D view (U-28) |
| copy | tile: Copy on a picked door or window |
| paste | tile: Add > Paste after Copy |
| small | tile: small 3D above the plan |
| large | tap the small 3D, or View |
| wall | tile: View > a wall |
| plan | tile: Back to the plan |
| leave | tile: Back |
| turn | tile: turn buttons while facing a wall |
| down | swipe down on the buttons (U-36) |
| up | swipe up / the handle |
| fit | tile: fit the room |
| settings | tile: More > Settings |
| share | tile: More > Share |
| export | tile: More > Export |
| floors | tile: More > Floors |
| help | tile: ? |
| x | tile: close a sheet |
| unit | tile: Settings > units |
| look | tile: Settings |
| hand | tile: Settings |
| ui | tile: Settings > Layout (test) |
| gest | tile: Settings |
| loupe | tile: Settings |
| ukey | tile: Settings |
| panel | tile: Settings |
| pieces | tile: the pieces panel handle |
| away | tile: Settings |
| side | tile: Settings |
| again | tile: Settings > Start over |
| floor | tile: Floors sheet |
| newfloor | tile: Floors sheet |
| dropfloor | tile: Floors sheet |
| same | tile: Floors sheet |
| copytext | tile: Share sheet |
| piece:door | drag or tap Add > Door [proved] |
| piece:window | drag or tap Add > Window [proved] |
| piece:level | drag or tap Add > Raised floor [proved] |
| piece:slant | drag Shape > Slant onto a corner [proved] |
| piece:nook | drag or tap Shape > Nook [proved] |
| piece:corner | drag Shape > Corner onto a wall [proved] |
| piece:square | tile: Shape > Square |
| piece:l | tile: Shape > L shape |
| piece:u | tile: Shape > U shape |
| piece:t | tile: Shape > T shape |
| drag:wall | pull a wall by the wall itself [proved] |
| drag:corner | pull a corner dot [proved] |
| drag:opening | slide a door or window along its wall [proved] |
| pinch | two fingers zoom and move the plan; the only way to zoom (U-47): also from a number, a handle or a wall, with something picked, as a second finger during a drag, and in 3D (journeys, blueprint-match) |
| split-drag | drag the Split tile of a picked wall onto a wall: the split and both lengths show live, the middle catches, let go splits there; let go off a wall says "Let go near a wall."; a tap still splits in the middle (U-51, test/owner-dec28.cjs) |
| halfway-mark | a 5 px mark at the middle of every wall's inside face, pointing into the room, wall colour; none on a wall under 30 px on screen or where a door or window covers the middle; numbers keep off it (U-51, test/owner-dec28.cjs) |
| drop-keeps-zoom | a piece or room let go keeps the zoom and slides into view; Fit shows when the view no longer fits (U-50, test/one-finger-zoom.cjs) |
| fmt:inches | every size of a foot or more says its inches, 15′ 0″, in the default style, 3D, wall view, typing, Share and Export (U-49, test/inches.cjs) |
| snap:square | a pulled corner catches 90°, 270° and 180° at itself and both neighbours; the turning handle catches a wall square to the screen (U-48, test/square-snap.cjs) |
| edge-slide | a wall or corner held at the screen edge: the view slides at the same zoom and the wall keeps growing; no re-fit on release (U-47, replaces U-40's zoom; blueprint-match) |
| dot:corner | one 28 px dot on every corner that can move, 48 px or more to the touch; press and slide it (U-44, test/edits-lab.cjs) |
| snap:90 | a corner catches 90° and shows a square mark (U-43, test/edits-lab.cjs) |
| carry:preview | a carried piece marks its drop spot and draws what it adds (U-43, test/edits-lab.cjs) |
| style | tile: Settings > Measurements and handles (U-45) |
| rot90 | tile: Turn 90° on a picked room (U-45, Floor Plan Creator style) |
| fpc:chains | always on in the Floor Plan Creator style: chained lines outside every side, thickness \| inside length \| thickness (U-45, test/fpc-lab.cjs) |
| fpc:handles | tap a corner, a wall or the room middle: its handles appear; nothing picked, none (U-45, test/fpc-lab.cjs) |
| fpc:turn | pull the round handle below a picked room; catches every 15° (U-45, test/fpc-lab.cjs) |
| fpc:pan | drag on empty canvas moves the view (U-45, test/fpc-lab.cjs) |
| fpc:3dpan | two fingers move the 3D view (U-45, test/fpc-lab.cjs) |
| fpc:thickness | tap a thickness number on a chained line and type it (U-45, test/fpc-lab.cjs) |
| fpc:blueprint | the look of the Floor Plan Creator style: navy lines, numbers on the line, short pieces faint, dots at breaks, angle arcs, ring handles, AREA label in a clear spot, thickness in the room when no line carries it (U-46, test/fpc-lab.cjs) |
| fpc:thickness-room | tap "walls 4½″" in a room with no thickness piece on its lines and type it (U-46, test/fpc-lab.cjs) |
