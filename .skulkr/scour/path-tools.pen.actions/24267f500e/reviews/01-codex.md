# path-tools.pen_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked click and drag completion, continuation, joins, handle gestures, options, and preview behavior.

## Findings

- **A refused Pen continuation join can delete the other path** (medium, existing ledger finding, still present). `packages/path-tools/src/pen/penJoin.ts` appends the other node's deletion even when the continuation edit returns no operations. The target path can disappear without its geometry being joined to the continued path.
- **Closing a Pen path by dragging its final handle can discard the drawing** (medium, existing ledger finding, still present). `packages/path-tools/src/pen/penActions.ts:204` passes the release callback's dependencies to the close operation. The release context lacks the dependencies needed for insertion or continuation. Auto-commit can therefore clear the draft without writing the closed path.

No new distinct finding confirmed in this pass.
