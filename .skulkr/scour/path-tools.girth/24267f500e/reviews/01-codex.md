# path-tools.part1_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked fillet subscriptions, Girth picking, editing and overlays, and handle-lock action wiring.

## Findings

- **An overlapping stroke can block clearing another stroke's visible width point** (low). `packages/path-tools/src/girth/girthActions.ts:138` picks the topmost stroke whose ink is within reach before checking for a clearable width point. When that stroke has no nearby width point, the command ends without considering the underlying stroke. The user can click a visible width marker and get no change.
- **Girth can edit a different subpath from the grabbed stroke edge** (low, existing ledger finding, still present). `packages/path-tools/src/girth/widthEdit.ts:103` searches anchors across the whole compound path after finding the edge. An endpoint on a nearby subpath can take the grip and receive the width edit.
