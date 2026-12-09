## Expand to Paths throws when one selected effect is a source of another selected effect above it
- where: packages/path-tools/src/pathEffects/actions.ts:270 (expandPathEffectAction.run)
- scenario: roughen two shapes (R1 below, R2 above), then tween R1 → R2; the tween T goes just under the upper source, so the stack is R1 < T < R2. Select all three and Expand to Paths. Effects are sorted by slot only, so R2's `deleteNode` op comes first; applying a delete removes the node's dependents too (`removeNode` cascades, per `buildDeleteOps`'s doc in packages/editing/src/actions/delete/delete.ts), so T is already gone when T's own delete op runs, which throws `unknown node id` mid-batch. Expected: every selected effect expanded, or a dependent already taken skipped, as `buildDeleteOps` does.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/actions.ts
- size: function
- cause: delete ops ordered by slot, not by dependency; no skip for nodes a prior delete cascades away
- confidence: likely

## Outline Stroke drops a stroke's per-anchor colors
- where: packages/path-tools/src/outlines/outlineStroke.ts:68 (applyOutlineStroke)
- scenario: a path whose stroke carries `vertexColors` (a per-anchor color ramp) is outlined. The region is filled with `{ paint: painted.paint }` alone, so the gradient along the stroke turns into the one solid stroke paint. Expected: the result looks as the stroke did, or the loss is refused or stated; nothing carries the colors over to the filled region.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/outlineStroke.ts
- size: design
- cause: only `paint` copied from the stroke into the outline's fill
- confidence: likely

## Files read
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 2 findings, files read: 17 -->
