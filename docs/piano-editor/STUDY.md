# Piano editor: users, design and test record (2026-12-28)

Owner's words: "We need to make sure we have a piano editor. There are so many pianos and it's critical it's placed in the right location."
What the builder needs is in `DESIGN.md`. This is a mockup on its own page. Room Lab E and the Android app are not changed.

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

## 4. Design, second round (FA)
The owner's ask (2026-12-28): no snapping; grand or upright and a few sizes; everything else only for people who look for it; find a piano by maker, model or serial number; a few designs for picking one. The first, full version is in git at b9f4e36.

**Goal:** the right size of obstacle in the right place, by someone who knows nothing about pianos, in two taps.

**Names and sizes.** No body fixes these names, and sellers disagree on the lengths, so each size is a usual one from the middle of its class.

| Kind | Name | Size used | What sources give |
|---|---|---|---|
| Grand | Baby | 5' 3" long | 5' to 5' 6" (Piano Buyer, Blue Book); Yamaha says under 6 ft |
| Grand | Parlor | 6' 2" long | 6' to 6' 10" (appraisal form), 6' 2" (Steinert, Lindeblad, for the Steinway A), 6' 8" (Blue Book) |
| Grand | Concert | 9' 0" long | 8 to 9 ft (Yamaha), about 9 ft (Piano Buyer), 8' 11" (Steinway D) |
| Upright | Console | 3' 6" high | 40 to 44 in (Yamaha, Blue Book, Piano Buyer) |
| Upright | Full size | 4' 0" high | 48 in and up (Yamaha, Piano Buyer) |

"Parlor" is a real trade name; "medium grand" is the other common word, so the search knows both. Spinets are rarely made now, and a studio upright (45 in) is 3 in from both upright sizes, so neither gets a button; the search finds them. The five footprints and heights are ours, picked inside those ranges.

**Kept:** real-scale outline, name on the piano, one finger pans and two zoom, separate feet and inches, undo, walls stop a piano, a red door when it is in the way.
**Moved behind More:** search, typed size, exact distance to two walls and angle.
**Removed:** snapping of every kind, lid, bench, sound point, player's space, checks list, lock, notes, units, 8 kinds of piano on the first view.

**Four ways to pick, different in where and when you choose**
1. **Tiles:** buttons under the plan; grand or upright, then a size. Two taps. Closest to the owner's words.
2. **Top box:** a baby grand drops in at once; the box at the top left changes kind and size on the plan. One tap for the usual piano; the most room for the drawing. Weak spot: it starts with a guess.
3. **Drag:** all five always under the plan; pull one into the room. One move, and the same habit as doors and windows. Weak spot: five small pictures at once.
4. **Line-up:** a full page with all five side by side at one scale. Best for seeing the difference. Weak spot: covers the plan while you choose.

Recommended: 1. Its size tiles can also be dragged into the room, so it holds what is good in 3.

**Search.** Accepts maker, model, nickname, kind, size in any common spelling, and a serial number, with typing slips. A serial number gives the maker's year, not the size: Yamaha's own look-up gives factory and year, and Klaviano, Lindeblad and Steinert describe the same. The same number exists at several makers, so the page asks whose it is and then asks for the size. It adds nothing for sound on its own.
Added to the owner's list: size, everyday name, digital pianos, and "not listed: pick a usual size or type yours". Year alone was left out because it says nothing about size.

**How others do it:** Yamaha's place-in-your-room page starts with Grands or Uprights, then a model. Steinway Room View swaps sizes in place. Mover and appraisal forms ask type first, then maker, model, year, serial number; one offers "Unknown". RoomSketcher and Room Planner start with a library or a search and leave size to a side panel. A phone reviewer of a room app asks for plain pieces by size before styles.

**Sound.** An object blocks sound that is short next to its own size; long waves bend around it (HyperPhysics). So length, width and height are what matters, and model names only help to find them. One thing left out on purpose: an open lid on a grand stands well above the case and would block and reflect more.

## 5. What the acoustics part and the Android app need

- **Room Lab E:** a `pianos` list in the saved room: kind, model, width, length, height, x, y, angle, lid, bench, lock, note, and where the size came from (maker, typed, estimate).
- **Android `domain`:** `SetupItem` holds one point and `KeepOut` is a rectangle that can't turn. Needed: a Piano item with an outline and an angle, a saved-file version step, and drawing on the plan.
- **Placement:** the optimiser moves a source as a point, 2 in from a wall. With a piano it must keep the whole outline inside and off the door swing.
- **Acoustics:** one source point can be fed from the sound point now, marked as an estimate. The lid, direction of the sound and the piano as an obstacle are not modelled; no claim should be made about them.
- **Transfer:** Room Lab E saves only in its own browser. There is no route from it to the Android app yet.

## 6. Third round, 2026-12-28

Owner: design 3; turning "feels weird"; a picture beside each size; no Exact place; pianos in the right-hand list. What was built is in `DESIGN.md`. The four designs of round two are in the project folder under `other-designs/`.

**How others turn things on a phone (UF):** IKEA's room planner uses a slider on phones. Planner 5D (Android) and magicplan use a handle on the piece. Keynote on iPhone uses two fingers and shows the angle, and also has a wheel. Live Home 3D holds the piece with one finger and turns it with a second. So the three ways here are the three that people already meet. Reddit was not read (needs the owner's Chrome).

**Walk-through (JM), with what it changed**
- **First-time user:** five pianos, one drop-down, nothing else to read. Tapping instead of dragging also adds one.
- **Turning, small phone, one thumb:** the slider works without covering the plan. The box at the top no longer blinks away while turning.
- **Typing a size, phone sideways:** the keys covered the row being typed. They now sit beside it.
- **Piano in front of a door that opens out:** nothing was said. Now it says it is in the way of the door.
- **Piano under a window:** the name's line ran over the piano. The name now moves aside or is left out.
- **Names:** "grand" ran over the case at some angles. It now takes the clearest spot inside.
- **Doors beside a piano:** all twelve still drag in, pick, resize and undo.

Results: 24 rules and 112 of 112 touch checks pass at four screen sizes; 96 pictures looked at, light and dark. Not tested: a real phone, a real hand, the buzz, a screen reader.

## 7. Fourth round, 2026-12-29

Owner: numbers on what phone users prefer, three more ways to turn, then very light alignment lines, with the best spots for the pianist worked out from the room. What was built, with every number and source, is in `DESIGN.md`.

**Walk-through (JM), with what it changed**
- **Buttons, holding:** a second finger on the plan used to stop the turn half way. It is now ignored until the button is let go.
- **Point, tapping another piano:** it picks that piano instead of turning the first one.
- **Lines and the room's area:** the lines ran through the words. The words now move aside.
- **Room with a slanted wall:** the middle of the narrow part was called the center of the room. It now says "Centered both ways".
- **Tap on ¼ turn or a button:** no finger is down, so nothing could show. The lines now stay about two seconds after every turn.

## 7b. Fifth round, 2026-12-29: buttons and slider in one bar (current)

**UF.** Owner, after testing all five: likes the buttons; the slider could work in a different spot; wants one uniform control for both kinds of people. Others: Spoak joins 15° buttons with a slider. Lightroom on Android: two users (Jan 2023, Jun 2024) say the angle jumps when the finger lifts, and one asks for a typed value; both posts have no replies, so this is a weak sign, but it matches how a thumb rolls. Premiere on iPhone: a catch at zero that can't be escaped for small angles. NN/g's two pages on sliders and steppers could not be read (the fetch limit), and Reddit is unread (Chrome not connected).

**FA.** Keep: tap, hold, slide, ¼ turn. Join: one ruler for all three. Move: off the bottom edge and away from Delete. Remove: Twist, Swipe, Point. Add: the resting place counts on lifting; steps go to round numbers; words over the hand. Two places are real alternatives; the top left box was ruled out.

**JM** (simulated touch, 4 screen sizes, not a real phone): 176 of 176 pass. Found and fixed on the way: faint words in the dark search box under the contrast standard; the bottom wall's number cut in half by the words over the bar; the area words cut by the bar beside the piano.

**The place.** The owner picked Under the room (Dec 30 UTC). The other place and the switch are out of the page, which gives the plan 57 px more height.

## 8. Test record (JM), second round (older version)
Run on the built page with real touch events at 360 x 640, 412 x 760, 820 x 880 and 760 x 360, plus the rules in node.

- **Newcomer:** add a piano in each design; first view holds no expert word (tested).
- **No snapping:** a dragged piano follows the finger to a tenth of an inch, also right beside a wall; turning stops at 88 degrees beside 90 (tested).
- **Changing one's mind:** back, another size, another kind, cancelled drag, second finger, undo, delete, reload, broken saved data (tested).
- **Details:** search by maker, model, slip of the finger, serial number, unknown maker, exact length; typed size; typed place (tested).
- **Trouble:** too big for the room, on another piano, in the door (tested).
- **Random:** 60 taps and drags per design per screen (tested).

Found by looking at the pictures, then fixed: the concert grand stuck out of its tile; the plan shrank to a stamp while numbers were typed; the hint covered the bottom wall; 9.375 was cut in its box (now 9 3/8); the line-up's grands looked like benches with the lid down; an empty column on the open foldable; a name running onto the keys of a turned grand.

Not tested: a real phone, the OnePlus Open, the phone's own keyboard over the page, TalkBack. Not read: Reddit (no Chrome connected). The search holds 52 sample models from 7 makers, not a full catalogue; the serial tables cover Steinway, Yamaha and Kawai.
