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
| ptadd | tile: Add point on a picked wall; the point goes where the wall was tapped (a ring shows it); the tile can be dragged onto a wall; also drag Shape > Point (U-62) [proved] |
| cut | tile: Slant on a picked corner (U-42); also drag Shape > Slant [proved] |
| square | tile: Make square on a picked corner that is not square |
| alone | tile: Move alone on a picked square corner |
| flip | tile: Turn on a picked door |
| ptdel | tile: Delete point, alone, on a picked point; the Delete key does the same; the room comes back exactly as before Add point, typed sizes included (U-62, test/points.cjs) [proved] |
| (lock, pin, free) | removed in U-57: nothing locks; a typed size only says which wall gives first, and stops being typed when a pull changes it |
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
| look | tile: Settings > Canvas: Like the phone, Light, Dark (U-65: Like the phone back) |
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
| copytext | tile: Share sheet; Copy the address in the consulting popup (U-66) |
| piece:door | drag or tap Add > Door [proved] |
| piece:window | drag or tap Add > Window [proved] |
| piece:level | drag or tap Add > Raised floor [proved] |
| piece:slant | drag Shape > Slant onto a corner [proved] |
| piece:nook | drag or tap Shape > Nook [proved] |
| piece:corner | drag or tap Shape > Point (U-62; was Corner) [proved] |
| piece:square | tile: Shape > Square |
| piece:l | tile: Shape > L shape |
| piece:u | tile: Shape > U shape |
| piece:t | tile: Shape > T shape |
| drag:wall | pull a wall by the wall itself [proved] |
| drag:corner | pull a corner dot [proved] |
| drag:opening | slide a door or window along its wall [proved] |
| pinch | two fingers zoom and move the plan; the only way to zoom (U-47): also from a number, a handle or a wall, with something picked, as a second finger during a drag, and in 3D (journeys, blueprint-match) |
| efield | a chip in the top-left box picks which size of the picked thing to type: a wall's Length, Cut before/after (slanted), Thickness; a door or window's Width, Left and Right space (plus Height, Above floor, To ceiling in wall view); a raised floor's Raised/Deep, Width, Depth (U-52, test/edit-box.cjs) |
| ebox | the feet box and the inches box at the top left (one box for angles and metric) open the keys; ft key reads "in ›"/"‹ ft" and switches box; a box you don't touch keeps its exact value, an emptied box counts as 0, 12 in or more carries into feet and the box shows the result (U-52) |
| showm | Show Measurement in the box: unticked hides that wall's number until it is picked; a split keeps both pieces hidden; undo (U-52) |
| note, noteshow, noteoff, notesave | the note button opens the wall's note: up to 40 letters with a count, Show on plan on or off, Cancel, Save (one undo step); a shown note stands inside the room beside its wall and goes out with the room's data; a note kept to yourself never does; a split keeps the note on the first piece; deleting the wall takes its note (undo brings it back) (U-52) |
| note:pad | U-64, 4 Mix: a shown note is a 20 px notepad on its wall at every zoom; its words show on the plan from 2.4 times the normal zoom; a tap opens it (Change, Delete); drag it anywhere; close ones stack with a count; a tap away while writing keeps the words; shown notes go into Share as words and Export drawing (test/notes/*.cjs) [proved] |
| video, cliphalt, clipshare, clipsave | 3D view > View > Save video: one 14 s clip (circles the room, looks down from above, looks across from inside) drawn on its own canvas, 720×720 MP4 (H.264) where the browser records it, else WebM; progress and Cancel; when done: the video, Share video where the phone can share files, Save video (on the published page through its downloads capability, which asks the viewer; elsewhere a download link), and a hint to press and hold the video; room, view and pick stay as they were; no numbers or notes in the clip (owner: "Video clip") |
| oshow, onote, omenu | a picked door or window's box: Width, Height, Left space, Right space; Show Measurement keeps its gap \| width \| gap line showing; note (40 letters, Show on plan); Edit opens its full menu (U-53, test/doors-windows.cjs) |
| mset, mtick, msplit, msize, mcancel, mok | the door/window menu, rows per kind as in the owner's 16 shots: Vertical position top/bottom, Height, Leaf split, Style, Closed in 3D, Handle, Sill inside/depth/outside, Arch, Opening color in 3D, Blocks Visibility region, Tag, Note, Show Measurement; Cancel drops, OK is one undo step. Stored only (no effect yet): Closed in 3D, Handle, Sill inside/depth/outside, Arch, Opening color, Blocks, Tag (U-53) |
| piece:opening … piece:dpocket | the list down the right side holds 12 kinds: Door, Window, Opening, Double, Garage, Roller, Sliding, Barn, Folding, Double folding, Pocket, Double pocket; held: name beside it, live gap \| width \| gap, no handles; let go: outline, end arrows, a round handle per kind (U-53) |
| underlay | a Door or Double door that opens outward, not picked or held, shows a flat faint swing area laid over the numbers' backings (no patch) and a thin quiet open-door line, no swing line; held or picked it has its swing line; inward doors keep the line (U-53, owner; test/doors-windows.cjs) |
| kinds list | Blueprint, Add group: the 12 doors and windows in a list down the right side under the heading Doors & windows (a drop-down once a second category comes); pull one left onto a wall, or tap it; up and down slides the list; letting go back on it cancels; the plan keeps its column free; Raised floor and Paste stay in the tools under the plan, one slim row (48 px) with the hint between undo and redo, so the plan gets the height; a tapped piece is picked with its handles clear of the box; with a door or window picked an outside number looks only along its own line and hides only when no room is left there; Earlier style unchanged (owner: "the right drop-down with doors and windows") |
| give | when typed sizes clash, the box lists the walls that can give; a tap picks one (U-52) |
| picked-alone | a picked wall shows only its own number on its own line outside it; the area and every other number hide; while a wall slides, the two walls whose lengths change show with it; numbers on the plan can't be tapped, a touch goes to what is under it (U-52) |
| point-drag | drag the Add point tile of a picked wall onto a wall: the point and both lengths show live, the middle catches, let go adds it there; let go off a wall says "Let go near a wall."; a tap adds it at the ring (U-51, U-62, test/owner-dec28.cjs, test/points.cjs) |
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
| piano:list | Add > Pianos (the right-hand list's drop-down, beside Doors & windows): Grand (Baby, Parlor, Concert) and Upright (Console, Full size); drag one left into the room, or tap it (U-59, test/piano.cjs) |
| piano:move | slide a piano; a wall stops it; very light alignment lines with a gentle 6 px catch while it moves and 2 s after (U-59, test/piano.cjs) |
| piano:bar | the turning bar under the room: tap an arrow (next 5° mark), hold an arrow (keeps turning), slide anywhere on it (100 px = 60°); the words above it say what the lines mean (U-59, test/piano.cjs) |
| piano:box | a picked piano's box at the top left: name, size, Edit, its sizes (U-59, test/piano.cjs) |
| piano:edit | Edit: Find my exact piano (maker, model, serial number, size, everyday name), or type length, width and height in feet and inches, each with a picture of what it measures (U-59, test/piano.cjs) |
| piano:tiles | ¼ turn and Delete on a picked piano (U-59, test/piano.cjs) |
| limits | 200 ft across, 100 ft high, typed and dragged; past them the reason and the consulting popup; a pinch always gets back to the whole room; a full store is said once in a popup with two Copy buttons, never silent; piano search takes 60 letters. Corners 40, doors and windows 60, pianos 20 are measured but off until the owner says yes (Dec 30, test/limits.cjs size save speed) |
| ceiling | tile: View > Ceiling shape opens the ceiling editor over the plan: 14 types, 4 add-ons, Plan goes back (U-67, test/ceiling-lab.cjs, test/ceiling/touch.cjs) |
| consult:mail | consulting popup: Email us to owlacoustics@gmail.com, the address as text you can select, Copy the address, no call button (U-66, test/consult.cjs) |
| marks:none | no number carries a ? and no hint talks about one (U-66, test/no-marks.cjs) |
| hint:slide | Blueprint hints say drag it, never slide anywhere (U-66, test/slide-words.cjs) |
| kinds:search | a search box under the list's drop-down looks through Doors, Windows and Pianos at once; No match when nothing fits; Escape clears it (U-65, test/item12.cjs) |
| piece:aw | Add > Walls > Slant in the right list; drag it onto a corner, or tap it, to cut a corner (U-70, audit row 43, test/f-rows.cjs) |
| down:pick | with the buttons hidden, a tap picks a piece and shows its handles; they drag; the buttons stay hidden until Show buttons (U-70, audit row 33, test/f-rows.cjs) |
| look:bp | the Blueprint look holds while drawing a room, in the which-size question (sizes in the warning colour) and facing a wall (thin ring handles, no ovals) (U-70, audit rows 58 and 31, test/f-rows.cjs) |
| level:one | a picked raised or sunken floor shows only the size the box is on (U-70, audit row 41, test/f-rows.cjs) |
| contrast:all | every text on 21 screens, light and dark, 360 and 414 wide, meets WCAG 2.1 AA (audit row 97, test/contrast-all.cjs) |
| grid | View > Grid: 1 ft squares (20 cm in cm and m), a darker line every 5, behind the plan and across the floor, on the floor and raised floors in 3D; on by default; only a picture, nothing snaps to it; not in the drawing export; Save video shows it when it is on (U-71, test/grid.cjs) |
| box:clear | no number on the plan sits under the size box at the top left, whatever is picked; a picked piano moves the room clear of it, above the turning bar (Dec 30, test/box-clear.cjs) |
| thumb:clear | while something moves, the numbers that change keep out from under the thumb, in Blueprint too (audit row 23, test/finger-lab.cjs) |
| fpc:splitmark | a point in a straight wall shows as a short line across the wall (U-60; a ring in U-58) with nothing picked; tap it to pick it, or press and drag it (U-58, test/split-mark.cjs) |
| fpc:3dpan | two fingers move the 3D view (U-45, test/fpc-lab.cjs) |
| fpc:thickness | tap a thickness number on a chained line and type it (U-45, test/fpc-lab.cjs) |
| fpc:blueprint | the look of the Floor Plan Creator style: navy lines, numbers on the line, short pieces faint, dots at breaks, angle arcs, ring handles, AREA label in a clear spot, thickness in the room when no line carries it (U-46, test/fpc-lab.cjs) |
| fpc:thickness-room | tap "walls 4½″" in a room with no thickness piece on its lines and type it (U-46, test/fpc-lab.cjs) |
