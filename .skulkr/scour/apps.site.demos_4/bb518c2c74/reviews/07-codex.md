# apps.site.demos.part2_2 single-pass review

Reviewed the 21 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Gesture and history state, HUD lifetime, input handling, and 3D projection | 1 |

## DEMO22-01 · P3 · HUD bitmap failure removes the independent button example

At `apps/site/demos/HudGalleryDemo.tsx:68`, the bitmap promise has only a success handler. If bitmap creation rejects, the image widgets and the flip button are never created. Their captions and backdrops remain, with no explanation for the empty cells, and the rejection escapes the effect. The demo should report that the bitmap failed and present the dependent button as unavailable.

Evidence is from the effect and its widget creation and cleanup paths. No browser tests ran. Stopped after the requested single pass.
