# Room Lab E: no locks, and taking a split out (U-57, 2026-12-29)

Owner, 2026-12-29: "I'm not sure what is with the locks on the walls but they are really annoying. I think you did that if I
manually entered a coordinate or something. Remove that shit. Also, I have no idea how to remove a wall I've split? We need to
fix that as well. If I can't figure it out, it's not easy enough for a normal person to intutively figure out."

## 1. Research (short)

Start: docs/BUILDER_E_FPC_STUDY_2026-12-27.md (Floor Plan Creator, the owner's reference app). Reddit could not be reached from
here (the earlier rounds hit the same wall; it needs the owner's Chrome), so user complaints below come from the owner's own
words and from vendor help pages only. Read 2026-12-29:

| App | How a split or extra corner comes out | What it tells us |
|---|---|---|
| Floor Plan Creator ([help](https://blackmana.freshdesk.com/support/solutions/articles/162992-how-can-i-edit-the-shape-of-the-rooms-)) | Modify > Move Corner, then drag one corner onto the next one | Hidden: a drag nobody guesses |
| Planner 5D ([help](https://support.planner5d.com/en/articles/8123706-unsplitting-the-wall-ios)) | Undo, or drag the joint point onto the next point | Same hidden drag; they needed a help page called "Unsplitting the wall" |
| Coohom ([help](https://www.coohom.com/es/helpcenter/floor-plan-edit-walls-split,-merge,-and-align)) | Double-click, or a Join button on the picked wall | The one app with a plain button |
| Live Home 3D ([help](https://www.livehome3d.com/support/help/ios/en/working-with-objects-walls)) | Merges by itself when the wall that split it is deleted | Works only for that one case |
| magicplan ([add corners](https://help.magicplan.app/add-corners), [delete walls](https://help.magicplan.app/how-to-delete-walls)) | Add Corner is a button; no help on taking one out (Undo only) | Easy to add, no way back |
| Polycam ([editor](https://learn.poly.cam/hc/en-us/articles/44278971384852)) | Not described | Same gap |

Pattern: adding a corner is a button, taking it out is a hidden drag or only Undo. That is the owner's complaint exactly. Locks:
none of these apps refuse a drag because a size was typed; a typed size is changed by dragging.

## 2. FA

1. **Goal:** a normal person draws their room on a phone, types sizes they measured, and fixes mistakes without reading help.
   Success: every wall drags after typing; a split comes out from the thing they are looking at, in one tap, and the room is
   exactly as before.
2. **Keep / remove / add:**
   - Remove: the lock (icon, shake, "was typed, so it stays", Unlock button, Size/Place locked tiles, ceiling lock, door place
     and width locks). It duplicated Undo and made the drawing refuse touches.
   - Keep, as a quiet preference: a typed size says which wall gives first. A second typed size never changes the first while
     another wall can give.
   - Add: Make one wall on a picked piece of a split wall and on its split corner. Delete on a piece does the same.
   - Fix: Delete on the second piece took away the far real corner and bent the room.
3. **Choices settled (small and reversible):**
   - The button says "Make one wall" (plain words, not "Join" or "Merge").
   - On a split corner that is still straight, Make one wall is the only button (Slant and Make square do nothing there).
   - After a piece was pulled out into a step, the pulled piece goes back to the old line. The step remembers which piece
     stayed. Rooms pulled apart before this keep no record; there the picked piece goes back, or the shorter one from a corner.
   - A wall split twice: Make one wall joins every piece in that line.
   - Only one typed size can't hold (the opposite wall of a box): the newer one wins, the older one follows and the hint names
     it ("Top wall follows, because the room is the same width there."). Two or more possible: the existing question stays
     ("Which one is wrong?"), because that choice is theirs.
   - Typing an angle in a room with every size typed no longer asks which typed wall may change (that question came from the
     locks): the turn that keeps the most typed sizes wins, and the wall that gave is named ("Left wall changed to fit the
     angle."). Undo puts it back.
   - A finished room keeps its clean look in the earlier style: no corner dots where typed sizes are, though every corner and
     wall still drags. Blueprint shows handles only on what is picked, so it is unchanged.
4. **Flows:**
   - Split: tap a wall > Split > the new corner is picked and shows Make one wall right away.
   - Take it out: tap either piece or the split corner > Make one wall (or Delete) > one wall, picked; hint "One wall again.
     Undo splits it back."
   - Data: the corner a split makes keeps `k`; the step a pull opens keeps `st` (the id of the piece that stayed). Doors and
     windows move to the joined wall at the same place; both notes are kept ("A · B"); a door on the short step wall goes and
     the hint says how many. Saved rooms: place locks are dropped when the page opens.
5. **Acceptance checks:** test/poly.test.cjs (every split position on a box and an L, each piece by Make one wall and Delete,
   the corner, pulled both ways; doors, notes and typed sizes; every wall drags after typing two sizes); journeys U-57 in the
   earlier style and in Blueprint; the three old lock journeys now check that nothing locks; inventory: lock, pin and free gone,
   join added.

## 3. JM (runtime, built page, 414×810, tap layout)

| Journey | Result |
|---|---|
| Split, then Make one wall on the split corner | PASS: box back exactly, door kept |
| Make one wall, and Delete, on the first and on the second piece | PASS (the second piece failed before: room bent) |
| Pull the second piece out 24 in, Make one wall on it | PASS: box back exactly, note kept; Undo brings the step back |
| A wall never split | PASS: no Make one wall |
| Type a door width, then pull its edge | PASS: it pulls; the width is no longer typed |
| Type a door's gap, then slide it | PASS: slides at once |
| Type the room's sizes, pull a side wall | PASS: moves on the first pull, no lock words |
| Blueprint style, same split journey | PASS |
| Type 60° at a corner of a fully typed box | PASS: goes in at once, the wall that gave is named, Undo brings the square back |
| Ready L, T and U shapes, every size typed | PASS: no dots left, as before |

Found in this round's pictures and fixed: after the fit button, a picked wall that starts under the edit box (the top or left wall) had its end, handle and number under the box, because the view only checked the wall's middle. It now slides until the whole wall, its handles and its number are clear; the same runs after Make one wall. Check: test/edit-box.cjs, every wall of 4 rooms on 3 phone sizes (57 checks pass; the build before fails 11).

Gaps: the lines check (test/lines-lab.cjs) can't read Blueprint numbers, so Blueprint layout is checked by pictures, not by that
check. Not tested: a real finger on a real phone. Open for real users: whether they find Make one wall without being told; the
split dots still show only when something is picked.
