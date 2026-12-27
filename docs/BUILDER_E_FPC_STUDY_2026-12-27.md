# Floor Plan Creator study for Room Lab E (U-45, 2026-12-27)

Owner, 2026-12-27: "Look just at the outside measurement interface. Pay close attention to when it shows up, how it shows it, how alignment lines work, how angles are shown and when, and how the numbers and lines change given different actions. … I want you to change our app to this functionality."

Sources:
- the owner's six phone screenshots of floorplancreator.net (FPC), taken Dec 27 9:11 to 9:13 AM;
- FPC's web app, opened in a cloud browser on Dec 27. A square room was added and Escape was pressed. The browser couldn't tap inside FPC's canvas, and FPC's 3D showed an error, so neither could be watched there;
- FPC's [help page](https://floorplancreator.net/help/faq) and [changelog](https://floorplancreator.net/changelog).

Reddit wasn't read, because it needs the owner's Chrome and Chrome isn't connected. FPC's YouTube videos weren't watched, because there's no sound or video playback here.

Marks: **Seen** means visible in a screenshot or in FPC's web app. **Changelog** means FPC's own changelog says so. **Guess** means neither shows it.

## What shows, and when

| State | What FPC shows | Source |
|---|---|---|
| Nothing picked | No handles. A green chained dimension line outside each of the 4 sides: thickness, inside length, thickness (14½″ \| 157½″ \| 14½″). Area in the middle of the room. The walls are grey and the floor is beige, with a dark line on the inside face. | Seen (shots 1, 3; web app) |
| Corner tapped | One 4-way arrow handle on the inside corner: a dark see-through circle with 4 white arrows. The corner's angle shows in the top bar ("Corner 90°"), not on the plan. The chained lines stay. | Seen (shot 4) |
| Wall tapped | The wall's inside face is lit green. 4-way handles sit on both ends. A 2-way handle at the middle has arrows across the wall and a small green square. The wall's length is shown larger beside it. The chained lines stay. | Seen (shot 6) |
| Room middle tapped (or a room just dropped) | The whole inside outline is lit green. 4-way handles sit on every corner and 2-way handles on every wall middle. A round turning handle sits below the room, with a dashed line up to the middle. | Seen (shot 5; web app) |
| Dragging a wall (slanted) | Its length sits on a line beside it ("110¼″"). Another slanted wall also shows its own length ("113″"). Angles show at corners that aren't square (60°, 145°, 65°), but not at the square one. Each chained line splits where a corner projects onto that side (top: 25¼ \| 55 \| 102¾ \| 14½). A dashed green line runs along the dragged wall to the edges of the canvas. The area changes (103.1 ft²). | Seen (shot 2) |
| Dragging a corner | The corner's angle shows. | Changelog 3.1.5 |
| Turning a room or symbol | The angle shows while it turns. | Changelog 3.1.6 |

The rule behind the split chained lines, worked out from shot 2 and checked against all of its numbers: each side's chained line runs between the outer ends of the plan and stops at every inside corner of a wall that faces that side.

## Snapping and dragging

- Snaps to 30° and 60° (changelog 2.1), with more snap angles later (3.3.5). Snaps to the grid (3.3.2). Snap distance is a setting (2.7.3). Walls snap to other walls (2.7.4). **Guess:** 90° and 45° snap as well.
- The handles show which way each one moves: 4 arrows go any way, 2 arrows go across the wall (seen).
- How much the view shifts while dragging is a setting (2.8). **Guess:** a drag on empty canvas moves the view, as in FPC's web app.
- FPC doesn't refit the view after every edit (seen in the web app: the room stayed put after the drop and after Escape).

## 3D

- The 3D button switches to a 3D view. The camera can be put anywhere ([home page](https://floorplancreator.net/)). The changelog adds a reset view (3.2), keyboard control (3.5.9), better zoom (3.6.2), several floors at once (FAQ), and colours you can change in 3D (3.1, 3.3.4).
- **Guess:** one finger turns, two fingers move and pinch to zoom. Walls aren't edited in 3D. This couldn't be watched: FPC's 3D showed an error in the cloud browser.

## What Room Lab E does now (U-45)

Settings > "Measurements and handles": **Like Floor Plan Creator** (the default) or **Earlier style**, which keeps everything as it was before.

| FPC behaviour | Room Lab E | Status |
|---|---|---|
| Chained lines outside every side, always on | Built from the rule above. They update live while you drag. Short pieces drop to a second row, so numbers never sit on each other. | Done |
| Real wall thickness | New room setting, 4½″ by default (FPC's own default is 37 cm). You change it by tapping any thickness number on a chained line and typing. | Done (new) |
| Area in the middle | Kept: the area stands on the floor, where most room is left. | Done |
| Nothing picked: no handles | No handles. U-44's always-on corner dots apply only in Earlier style. | Changed |
| Corner: one 4-way handle on the inside corner | Done. Dragging it moves the corner any way, so walls slant, with the same snapping as "Move alone". The angle shows near the corner, because typing it there needs a place (FPC uses its top bar). | Done |
| Wall: 4-way ends, 2-way middle, length shown large | Done. The large length can be tapped to type. | Done |
| Room middle: all handles plus a turning handle | Done. The turning handle catches every 15° (FPC's exact steps aren't known). A "Turn 90°" button sits in the tray. A room with a raised or sunken floor won't turn yet. | Done |
| Slanted wall's own length line | Done for every slanted wall, and for a picked wall whose length isn't one piece of a chained line. | Done |
| Angles of corners that aren't square | Shown at all times. FPC's shot shows them while dragging; whether they also show at rest isn't known (Guess). | Done |
| Dashed line along the dragged wall to the canvas edges | Done for a dragged wall. A dragged corner gets one along each of its walls (Guess). | Done |
| Drag on empty canvas moves the view | Done. Before, it did nothing unless you had zoomed, and with something picked it moved that thing from anywhere. | Changed |
| View stays put | The view moves only when the room would leave the screen. | Kept |
| 3D: one finger turns, pinch zooms | Already worked. | Kept |
| 3D: two fingers move the view | New. Fit resets it. | Done (new) |
| 3D: tap a wall to face it and edit its doors and windows | Kept. FPC doesn't do this. | Kept |
| Doors and windows in the chained lines | Not done. While a door or window is picked, its numbers show in the earlier style. | Gap |
| Several rooms, moving a whole room, clone, mirror | Not done: Room Lab E has one room per floor. | Out of scope (menus) |

## Removed or changed in the FPC style (owner rule: no silent removals)

1. The always-on corner dots (U-44) now show only when something is picked. They're kept in Earlier style.
2. Dragging from anywhere to move what's picked is replaced: a drag on empty canvas moves the view, as in FPC. To move something, drag its handle, or drag the wall itself.
3. The numbers beside each wall (U-39/U-43 placement, gliding) are replaced by the chained lines. Earlier style keeps them.
4. The "next size to type" highlight (the "?" numbers) doesn't show on chained lines. Typing still works from a chained number or the big number of a picked wall, and Earlier style keeps the highlight.
5. A picked wall's band is no longer filled with the accent colour. Its inside face is lit green instead.
6. A dragged corner handle moves the corner on its own ("Move alone"). Before, a corner between two square walls moved both walls and kept the room square. That still happens when you drag the corner itself without picking it first.

## Testing

The CI job `fpc` (test/fpc-lab.cjs) runs real touch events on 414×810 and 360×780 pages. It checks every state above (A to L) in a square room, and the at-rest state in L, U and T rooms. All earlier checks still run against Earlier style (test/hand.cjs opens the lab in Earlier style unless a check asks for `fpc`). None of this has been tried on a real phone.

## FA (functional architecture audit)

**Goal (owner):** the measurements and editing behave like FPC. Measurements are always on and give the same information (thickness, inside length, outside total as the chain, area). Handles appear by what is picked. Numbers never leave the canvas, never cover a handle, and never sit on each other.

| Flow | Entry → exit | Feedback and state | Acceptance check (test/fpc-lab.cjs) |
|---|---|---|---|
| See the room | Open → nothing picked | Chained lines on 4 sides, area, no handles | A, first visit, L/U/T rooms |
| Fix one corner | Tap the corner → drag its 4-way handle → let go | Angles show, dashed lines run along both walls, chains split, area is live. The handle turns green while held | B, E |
| Move or measure one wall | Tap the wall → drag its 2-way middle (slides) or a 4-way end (corner goes any way). Tap the wall again to type its length | Length shown large; the wall's inside face is lit | C, C2, F |
| Change the whole room | Tap the room middle → drag any handle, or the turning handle | Outline lit; every handle shown; the angle shows while turning | D, E, F, G |
| Look around | Drag empty canvas / pinch | The view moves; the room stays the same | H |
| Wall thickness | Tap a thickness number → type → OK | All 8 thickness numbers follow | I |
| 3D | View > Large 3D → one finger turns, two fingers move, pinch zooms → Back to the plan | Same style on return | J |
| Go back to the old look | Settings > Earlier style | Old corner dots and numbers | L |
| Interrupted drag | The phone cancels a touch | Nothing changes | D2 |

**Decided (owner, 2026-12-27, relayed):** the default wall thickness stays 4½″.

**Snapping in the FPC style (proved in CI job fpc, M and E to G):**

| Handle | Snaps to | How strong | FPC |
|---|---|---|---|
| Corner (4-way) | Lines through other corners; 90°; whole degrees; 15° steps while moving fast (this covers 30°, 45° and 60°) | 90° catches within 10 px and holds until 16 px | 30° and 60°, plus "more snap angles" (changelog 2.1, 3.3.5) |
| Wall middle (2-way) | Whole feet; in line with other walls; the same length as another wall | Whole feet catch and hold (U-39); the inches between come after the finger stays still 0.8 s | Snap distance for walls is a setting (2.7.3) |
| Turning handle | Every 15° | Within 3° | The angle shows while turning (3.1.6) |
| All of them | Snap > Snap off turns snapping off | | |

There's no grid snap (FPC has one, 3.3.2). Whole feet do that job here.

**Owner-relied features in the FPC style (CI job fpc, M):** Split on a picked wall, Slant on a picked corner, typing a size (tap the picked wall again; 13 ft typed), whole-foot snap (216 in and 228 in) and the 90° catch (65° back to 90°) all pass.

**Not decided by evidence (guesses, listed above):** whether angles show at rest, the snap step while turning, the dashed lines on a corner drag, and FPC's 3D controls.

## JM (journey mode)

- **Runtime coverage (run on commit 1c5f913, all 18 jobs green):** the FPC check has 134 passes and no fails. Inventory has 37 passes (87 entries). Edits has 43 passes. The earlier style still runs all 91 journeys (91 passes) and 4 persona sets in CI (journeys-1..3, personas-1..4, snap40, feel, handles, finger, edits, inventory). The FPC style runs the journeys A to L, C2 and D2 at two phone sizes, plus a first visit and L, U and T rooms (CI job fpc).
- **Not covered at runtime:** a real phone and a real thumb; dark mode in the FPC style; doors and windows on the chained lines (not built); a room with a raised floor turning (blocked on purpose, with a message).
