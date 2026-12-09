# Weasel single-pass review of core.canvas.nodeShapes_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the six files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Derived parts, path and group paint, image fallback, and stroke reach | 1 |

## D1. A derived part with marker-only paint is pickable along its invisible line

- Where `packages/core/src/canvas/nodeShapes/derivedPainter.ts:167`
- Severity low
- Scenario A multipart derived path has an open part with an arrowhead but no line paint or fill. With nonzero pick tolerance, clicking near the middle of the invisible line can select it. Only the marker should be pickable there.
- Evidence Static trace. The part passes stroke reach but omits the stroke itself, so inkCovers misses its marker-only branch. No runtime probe.

Stopped after the requested single pass.
