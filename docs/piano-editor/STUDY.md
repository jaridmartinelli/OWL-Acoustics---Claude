# Piano editor: users, design and test record (2026-12-28)

Owner's words: "We need to make sure we have a piano editor. There are so many pianos and it's critical it's placed in the right location."
This is a mockup on its own page. Room Lab E and the Android app are not changed.

## 1. What people need (UF)

| Seen | Where | What it means here |
|---|---|---|
| Floor Plan Creator's symbol list has no piano (web demo, 2026-12-28; the Android app was not opened) | floorplancreator.net demo | Nothing to copy for the piano itself. Its furniture handling is copied: drag, turning handle on a dashed line, side pulls, locks |
| Floor Plan Creator shows no distance from furniture to walls | same | The gap to two walls is our addition, always visible |
| "a grand piano in the toolbox … set the dimensions, add a bench"; could not "accurately cut the arced side" | Piano World forum, 2014 | Real grand outline, size by model or typed, bench |
| Players tape a place as: front corner about 4 in from the wall, rear corner 17 to 18 in | Piano World forum, 2016 | "Keyboard end" and "Far end" to the wall; typing one turns the piano about the other |
| Questions about which way the lid opens, room for the bench, room to pull the action out | Piano World forum, 2016 | Lid drawn, player space drawn and checked. Action removal is not checked |
| People fall back on graph paper, bed sheets, cardboard and paper templates | Houzz, Piano World, Steinway's paper template | Typing exact inches must be quick |
| RoomSketch3D has 5 pianos, only the colour can be changed; Yamaha has a size comparison and an AR view | their sites | Many models plus own size is the gap in the market |

Not read: Reddit (needs the owner's Chrome, not connected at 08:55 UTC on 2026-12-28). The review the owner mentioned was not available to us.

## 2. Sizes

53 models in seven kinds. Every figure is the maker's own, except: small uprights (Blue Book of Pianos: height bands, about 5 ft wide, 2 to 2½ ft deep) and the square grand (one antique dealer listing). Steinway's brochure gives no height for grands, so the height box says "Not given". Fazioli publishes lengths only as far as we found, so it is left out. Full list with links: `sources.md` in the project folder.

A grand's outline is our own drawing, made by proportion between a 5 ft 1 in and a 9 ft one, checked against a 6 ft 10½ in one (within 6% of its width, about 3½ in). Length and width are exact; the curve is not.

## 3. Placement and sound

Sourced: about 2 ft in front of the keys (Yamaha); away from sun, vents and open windows (Yamaha, Kawai, M. Steinert); lid into the room (Piano Buyer, Thomann); the board under the strings is the main source, the case at least 20 dB lower (Acoustics 2006 paper 88); lid open, low notes spread all round, middle notes lean away from the keyboard end, about 3 kHz goes up and to the sides (Brandner and others, DAGA 2020).
Sources disagree on the best place (hand's width off the wall, 1/5 or 1/3 along it, 45° in a corner, straight side on an inner wall). So the editor shows distances and never claims a best spot.
Our estimates, labelled so on the page: the sound point (middle of the sound board) and its height; how far an open lid reaches on the plan.

## 4. Design (FA)

**Goal.** Put a real piano exactly where it stands or will stand, on a phone, in under a minute. **Users.** The owner; people setting up a music room, studio or lesson room. **Done when** the two wall gaps and the angle match a tape measure to 1/16 in.

**Kept from Room Lab E:** look and colours, box at the top left with separate feet and inches, fraction tape and keys, one finger pans and two zoom, smart snap on or off, notes, Show Measurement. **Added:** eight kinds to drag, model list, live gaps, far-end method, lid, bench, warnings. **Left out:** a mirror button (a grand's curve is always on the player's right), any "best place" advice.

| Requirement | Flow | Check |
|---|---|---|
| Drag a piano in | Add > drag a tile > let go on the plan | It lands inside the room, picked; let go on the buttons and nothing is added |
| Choose the exact model | Add > tap a tile > list or search | Maker's size to 1/16 in; says when it doesn't fit the room |
| Move | Tap it, drag it | Never goes through a wall; gaps update; one undo step |
| Turn | Round arrow, Turn 90°, or type degrees | Catches walls within 4° and every 15° |
| Exact place | Box: wall gap, then type | The typed gap is exact, the other one stays |
| Place at an angle | Angle > Keyboard end / Far end | Both ends exact |
| Own size | My own size > shape > pull or type | Opposite side stays; a listed model turns into "my own" |
| Don't make mistakes | Automatic | Door swing, player space, overlap, window, lid side, too big: warned, never blocked |
| Go back | Undo, redo, reload | Everything undoes; the plan survives a reload |

**Open choices for the owner:** see the report.
**Good next, not built:** will it go through the door and round the corner (movers' sizes); room to pull the action out of a grand; cello, drums and amps the same way; the piano in 3D.

## 5. What the acoustics part and the Android app need

- **Room Lab E:** a `pianos` list in the saved room: kind, model, width, length, height, x, y, angle, lid, bench, lock, note, and where the size came from (maker, typed, estimate).
- **Android `domain`:** `SetupItem` holds one point and `KeepOut` is a rectangle that can't turn. Needed: a Piano item with an outline and an angle, a saved-file version step, and drawing on the plan.
- **Placement:** the optimiser moves a source as a point, 2 in from a wall. With a piano it must keep the whole outline inside and off the door swing.
- **Acoustics:** one source point can be fed from the sound point now, marked as an estimate. The lid, direction of the sound and the piano as an obstacle are not modelled; no claim should be made about them.
- **Transfer:** Room Lab E saves only in its own browser. There is no route from it to the Android app yet.

## 6. Test record (JM), on the page itself

How: Chromium in GitHub Actions, real touch events, at 360×640, 412×760, 820×880 and 760×360. 35 touch checks at each size (140 in all), 18 geometry tests, 59 pictures in light and dark, every picture looked at. **Not tested:** a real phone, the OnePlus Open, TalkBack, iPhone.

1. **Who and goal.** A phone user who wants one piano at an exact place.
2. **Newcomer.** The page opens on a placed, picked piano with both gaps showing. First drag works without reading anything. Pass.
3. **Whole tasks.** Drag in, choose a model by search, move, turn, type both gaps, place at an angle by its two ends, own size, note, centimetres, second room. Pass.
4. **Mistakes.** Drop back on the buttons, drag off the screen, a second finger mid-drag, a cancelled touch, a gap that is too big, a piano too big for the room, unfolding while typing, broken saved data, 60 random actions then undo to the start. Pass.
5. **Layout and access.** No button cut or off screen; every number drawn, none on another number or on a piano; works from a keyboard. Pass. Box chips are 28 px high with a 38 px touch area, as in Room Lab E; that is under the 44 px advice.
6. **Found and fixed**, by impact:

| Found | How | Fix | Kept from coming back by |
|---|---|---|---|
| Every gap number vanished after an edit, and all checks still passed | Looking at the pictures | A stray comment had cut off the line that draws them | A check that every gap has its number on the plan |
| A tap right after a drag did nothing | Touch checks | Buttons now act when the finger lifts | "Undo right after a drag" check |
| Edit box covered the window and part of the room | Pictures | The room stands below the box where there is height for it | Pictures at each size |
| Numbers lay on the piano, the bench or the turning handle | Pictures | Numbers look for free space beside their own line | Overlap check over 13 set-ups, twice each |
| Sixteenths far too small, "7′ ⅞″" without its 0 | Pictures | Same size as ½; the 0 is shown | Pictures |
| One typed gap could shift the other on a slanted wall | Geometry tests | Solved for both; says so where it can't be kept | Test with 1200 random places |

7. **Checked again** after each fix with the whole set.

Known limits: on a phone 640 px high the box still covers part of the room's top; the picked piano is slid clear of it. "Every wall" with a piano at 45° gets crowded on small screens.
