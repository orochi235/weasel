# Weasel single-pass review of core.canvas.nodeShapes_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the six files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Stroke outlines, pose bounds, and fallback painters | 1 |

## D1. Animating a trim can put a square cap outside a path pose’s reported bounds

- Where `packages/core/src/canvas/nodeShapes/pathPosePainter.ts:40`
- Severity low
- Scenario A path-posed mark has a straight open path with a square-capped stroke and an authored trim that ends well before the path endpoint. Animate the trim to reveal the full path. The painted cap extends beyond the endpoint, but drawn bounds still merge the original path box with the authored trimmed stroke box.
- Evidence Static trace. Paint reads the animated trim, while drawnBounds passes the authored stroke to strokedPathBounds. No square-cap allowance is added on this path. No runtime probe.

Stopped after the requested single pass.
