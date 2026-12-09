# core.canvas.SceneCanvas.part2_1 single-pass review

Reviewed the 25 files in the Skulkr area manifest at Weasel main commit `8555c85eec15ffd0028741c5241fad5fc471bfc9`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Provider and tool lifecycles, selection seeding, picking, camera bounds, and view handles | 1 |

## SC21-01 · P3 · Returning to a previously mounted scene can restore cleared selection

`packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts:57` keeps only the last seeded scene, although the helper promises to seed once per scene. Keep one canvas mounted, open scene A with an initial selection, and clear that selection. Swap to scene B and then return to A with its original initial-selection options. B has replaced A in the ref, so the layout effect reapplies A's initial selection and overrides the user's cleared state. The existing scene-swap test covers the first visit to each of two scenes. A return visit should preserve A's empty selection.

Evidence is from static inspection of the seeding effect and the existing scene-swap test. No tests ran. Stopped after the requested single pass.
