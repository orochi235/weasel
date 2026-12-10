# diagram.part1_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of the diagram view, edit adapters, body construction and responsive placement, stencil ghosts, and chain layout.

## Resizing a diagram body leaves its port labels at their original offsets

`packages/diagram/src/bodyFollower.ts:35` restacks only children with a `bodyRow` index. Port labels created by `packages/diagram/src/buildBody.ts:105` and its perimeter-label path have no such index. They remain at their old local coordinates when the shape changes size, although the port anchors follow its geometry. Preserve the identity of each port label and recompute its position when resizing the body.
