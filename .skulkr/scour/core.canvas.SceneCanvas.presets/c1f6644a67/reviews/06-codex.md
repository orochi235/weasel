# Weasel single-pass review of core.canvas.SceneCanvas.part1_3

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 17 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Preset resolution and memoization, point picking, and view bounds | 1 |

## D1. Selecting a sheared copy can use the wrong screen-pixel tolerance

- Where `packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:61` (`inCopy`)
- Severity low
- Scenario Pick near a diagonal edge of a sheared copy with nonzero point tolerance. The query moves the pointer back to the source and measures distance using only the two transformed axis lengths. Those lengths omit the angle between the axes, so a near-edge click can be missed or accepted farther away than configured. The tolerance should be measured against the copy as drawn on screen.
- Evidence Static trace. The two column norms omit the cross term of the affine screen-distance metric, while `slopForStrokeHit` builds a diagonal transform from those norms. No runtime probe.

Stopped after the requested single pass.
