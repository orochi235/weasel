# symmetry single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on symmetry copy placement, nested bounds, bake behavior, and guide dragging.

## Findings

- **Group rotation and reflection can leave the symmetry axes in their prior orientation** (existing ledger finding, still present). `packages/symmetry/src/group.ts:66` supplies the copy generator with the pose's center but no orientation or scale. Children transformed through the group can rotate or reflect while the repeat or mirror directions are still calculated from the untransformed specification.
- **The earlier nested-copy explosion no longer matches the reach calculation.** `packages/symmetry/src/frames.ts:85` caps explicit composition and switches to a conservative bound when combining the copy lists would exceed it.

No new distinct finding confirmed in this pass.
