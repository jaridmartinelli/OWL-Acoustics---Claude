# Room Lab E snapping, step by step against Floor Plan Creator (U-47, 2026-12-27)

Owner, 2026-12-27: "Snapping feels off still". Third report (U-32, U-39, U-43). This compares each step with what the FPC study
(`BUILDER_E_FPC_STUDY_2026-12-27.md`) found. FPC facts come from its changelog; anything marked **guess** was not seen.
What exactly feels off to the owner is still being asked; this list is what differs on paper.

| Step | Room Lab E before (U-46) | FPC | Room Lab E now (U-47) |
|---|---|---|---|
| What catches a wall | Whole feet, every 5 ft, other walls' lines, equal lengths | Snap distance setting (2.7.3); walls to walls (2.7.4); grid (3.3.2) | Same targets |
| How early (fast finger) | Whole feet within 7 px, 5 ft within 10 px, lines 7 to 11 px | One snap distance for all, set by the user; **guess:** about a fingertip | Whole feet 12 px, 5 ft 16 px, lines 10 to 14 px (a fingertip) |
| How early (slow finger) | A third of the fast reach (to stop beside a target) | **Guess:** the same at any speed | Unchanged from before for lines; round sizes half (so 61° and 5′ 11″ are still reachable without typing) |
| What catches a corner | 90°, lines through corners, 15° steps only while fast | 30° and 60° (2.1), more angles later (3.3.5); **guess:** 45° and 90° | 90° first, then 45°, 135°, 30°, 60°, 120°, 150° within 12 px when moving at normal speed |
| How hard it holds | 90° caught at 10 px, held to 16 px | Unknown | 90° caught at 16 px, held to 24 px; round sizes held to 1.6 times their reach |
| What wins when two compete | 90° before lines; lines before round sizes | Unknown | Same order |
| What shows when it catches | Guide line, 90° mark, the number jumps to the round size | Guide line, angle label | Same; the number is the Blueprint number on its line |
| At the screen edge | The view zoomed out (U-40) | The view pans; zoom is two fingers | The view slides at the same zoom; zoom is only two fingers (owner: "pinch, not scroll with 1 finger") |

Tests holding this: snap40 (40 sizes reached by drag, smart and off), journeys (fast pull catches a window middle, slow pull stops
beside it, whole inches), fpc (whole-foot and 90° snap in the FPC style), blueprint-match (pinch-only zoom, edge slide).
Not tested: how it feels on the owner's phone.

## U-48: square and straight corners (owner: "90° doesn't snap at all. I don't think 180° does either.")

| Where | Before (e12e9c5) | Now |
|---|---|---|
| 90° at the pulled corner | Caught within 16 px, held to 24 px; off in fine moving | Same reach, also in fine moving and after a pause |
| 270° at an inside corner, and any corner over 180° | Never (the check stopped at 179°) | Caught like 90° |
| 180° at the pulled corner | Only if a line through another corner happened to fall there | Its own target: the line between the two neighbours |
| 90° or 180° at a neighbour | Only if it lined up with the screen | Caught on the line square to, or carried on from, the neighbour's other wall |
| On a rail | Only lining up with other corners | Each target where it crosses the rail |
| Two at once | n/a | Nearest wins; if both meet near the finger, both hold |
| Turning handle | 15° steps only | A wall square to the screen within 4° first |
