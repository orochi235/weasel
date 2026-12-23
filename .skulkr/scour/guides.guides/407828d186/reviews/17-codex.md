# guides.guides — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered alignment and spacing geometry, scene bounds, guide-layer rendering, and guide storage and history operations.

## A mixed-level selection can snap to a group whose bounds include the selection

Medium severity. Confirmed by source inspection in `packages/guides/src/guides/alignment/sceneBounds.ts` at `siblingIds` and in `packages/guides/src/sources/targets.ts` at `targetIds`. The sibling filter excludes selected nodes and their descendants. With a selected root and a selected child in a different root group, that second root group can still enter through the first node's sibling list. If the group bounds derive from child ink, they include part of the moving selection. Alignment and spacing can then advertise the selection's original geometry as a stationary target. Exclude ancestor targets whose advertised bounds depend on the moving subtree.
