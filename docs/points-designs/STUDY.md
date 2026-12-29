# Study: adding and deleting points on a wall (2026-12-29)

## 1. Today's version, walked as a newcomer (real page, touch events, 372 x 828)

1. At rest nothing shows where the wall was split. The halfway ticks look like points; the point does not show.
2. One thing has four names: Corner (Shape group), Split (picked wall), "Corner added" (message), Make one wall (to take it out).
3. Split puts the point in the middle of the wall, not where you touched.
4. Splitting a typed 20' 0" wall shows 10' 0" and 10' 0"?: the typed size is gone.
5. A picked point offers one button, Make one wall. It does not say delete, and with several points it takes out all of them.
6. The box shows "Angle of this corner 180°", which helps nobody.
7. Delete is dimmed on plain walls and gives no reason.

## 2. Other apps and their users (UF, phone first)

- Floor Plan Creator (Android, web demo tried by hand): tap a wall, a green square marks the spot, Corner adds a corner there and picks it, Delete takes it out.
- Planner 5D (Android, iOS help): a wall division tool; joining is undo, or dragging the joint onto the next point. It needed its own help page.
- magicplan (phone): tap a wall, a marker shows the place, Add Corner. Reviews: "This app is not intuitive"; "couldn't figure out how to go back" (Mar 2022); "Editing plans is nothing short of painful" (Aug 2024).
- SmartDraw: Add Corner, then click the wall. Live Home 3D: no points.
- Map apps on phones: Fulcrum: drag the + between points to add, tap a point and then the bin to delete. Vespucci: drag the small x in the middle of a line. Merginmaps: Remove on a picked point.
- Drawing apps: Illustrator on iPad: tap the path to add; tap a point, then Delete. Lightroom Classic: users missed dragging a point away when it was taken out (2016).
- What goes wrong, from map forums: points that cannot be deleted on a phone because it needs a right click (Esri, asked repeatedly); points added by accident while panning (Esri iOS); points moved by accident while dragging the map (OpenStreetMap iD); people prefer tapping the place over aiming with a crosshair (Field Maps).
- Hidden gestures: 8 % of 64 people found a double tap from a pulsing control, 56 % with the best hint (Aalborg University).

Preserve: tap the place, then a named button. Avoid: right click, long press, double tap, delete by first touch. Not read: Reddit (reachable only through the owner's Chrome, which was not connected), Adobe's forum and help pages (refused). Forum posts and reviews are complaints, not a sample of all users.

## 3. FA, short

Goal: add a point where I want it, see it, take that one out again, without help. The five rules that decide the rest are in DESIGN.md. Kept: pull a point, step walls, Slant, Make square, Delete for real corners. Combined: Corner, Split, Make one wall and Delete into Add point / Delete point. Taken out of the ways: the Corner tile (way 3 has Point instead).

## 4. JM, in the running mockup

How: Chromium 158 with real touch events, no person. Tested = run here. Simulated = a scripted finger stands in for a hand.

| Check | Result |
|---|---|
| Journeys on the owner's room, slanted wall, 18" wall (after a pinch), 4 points on one wall, door 4" from a point: add, pull, delete, undo, double press, wrong button, accidental pull, typed sizes | tested: 228 of 228 at each of 336 x 716, 360 x 640 dark, 414 x 810 and 884 x 1104 |
| Wall drag, pinch (also starting on a dot), sliding the plan with one finger | tested: unchanged in all five |
| 688 random rooms: add then delete gives the same room, doors do not move | tested: 688 of 688; 683 of 683 with several points; 688 pulled-out points deleted; 12 more walls had no space for a point and say so |
| Random fingers, about 40 s for each way | tested: no broken room, no script error |
| Interrupted touches | tested: 7 of 7 leave the room as it was |
| Contrast, WCAG 2.1 AA, 33 pairs each in light and dark | measured: text lowest 5.62:1 (needs 4.5), marks lowest 4.08:1 (needs 3) |
| First try by a person who has not seen it | untested |
| A real phone, a real thumb, unfolded in the hand | untested |
| Screen reader: picking a wall or a dot on the plan has no spoken route, today as well | untested, known gap of the builder |
| Saving and opening again | not in the mockup; it starts fresh each time |

Found and fixed on the way: a typed size was lost when points were deleted in another order; a picked point was let go when its size was typed; the door on the bar sat too high; lines crossed handles; numbers covered the dots when a picked top wall pushed the plan down.

Left as they are: an 18" wall is about 8 px long at normal zoom, so ways 1, 2 and 4 need a pinch first (picking such a wall needs one today too). In way 2 the + slides with the plan for a quarter of a second after a wall near the size box is picked, so a very quick second tap can miss.
