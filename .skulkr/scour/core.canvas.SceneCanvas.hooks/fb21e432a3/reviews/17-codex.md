# Weasel single-pass review of core.canvas.SceneCanvas.part2_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 25 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Camera and gesture updates, tool and action wiring, and scene and selection lifecycle | 1 |

## D1. Returning to a live scene can restore a selection the user cleared

- Where `packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts:57` (`useSeed`)
- Severity low
- Scenario Open live scene A with `selectionOptions.initial`, clear the selection, switch the same canvas to live scene B, then return to A. If A is still empty and its initial IDs still exist, the canvas selects them again. The seed is documented as once per scene, so returning to A should preserve the cleared selection.
- Evidence Static trace. The ref remembers only the most recent scene, so visiting B makes A eligible for seeding again. `useBakedScene` explicitly supports swapping live scenes. No runtime probe.

Stopped after the requested single pass.
