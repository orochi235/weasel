# Findings: guides.guides

## Nearest-neighbor ties are decided with exact `===` while every other comparison uses EPS, so near-equal neighbors lose a gap
- where: packages/guides/src/guides/alignment/spacing.ts:66 (measureGapSpans), also :178-183 (ownGaps)
- scenario: Box A at x 0..10. Boxes C1 and C2 both sit to its right with their left edges at 100 and 100.0000000001, the kind of float noise a rotated or plane-mapped box picks up. Neither blocks the other's strip, because `hitsStrip` needs `lo(c1) < lo(c2) - EPS`. `measureGapSpans` keeps only C1, since `lo(c2) === lo(c1)` is false, so the A→C2 gap is never measured and can't serve as a reference gap. `ownGaps` does the same with `hi(t) === L` / `lo(t) === R`: the box's own gap to C2 is dropped, and `equalGaps` marks one fewer gap. The doc comment says "every one tied for nearest", but the tie test is exact while every other test in the file allows EPS.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: exact equality where the file's EPS tolerance applies
- confidence: likely

## `createAddGuideOp`'s inverse taken before apply removes the guide outright, unlike the other two guide ops
- where: packages/guides/src/guides/ops.ts:30 (createAddGuideOp invert)
- scenario: The store already holds guide `g1` at offset 10, and `createAddGuideOp(store, {id:'g1', offset: 20})` has not been applied. Its `invert()` gives `createRemoveGuideOp(store, guide)`, which deletes the stored `g1`, because `held` is still undefined. `createReplaceGuideOp` and `createRemoveGuideOp` both track `applied` and give the pre-apply inverse ("before, it puts `from` back" / "adds `guide`"). Add answers the same question a third way, with no `applied` flag. I found no core path that inverts before apply (recorder and boundOps invert after apply), so a caller would have to do it by hand.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/ops.ts
- size: line
- cause: missing `applied` guard
- confidence: likely

## `sameGuide` treats an explicit `span: undefined` as different from no `span`
- where: packages/guides/src/guides/sameGuide.ts:6
- scenario: The store holds `{id, axis, offset}`, and a caller re-adds `{id, axis, offset, span: cond ? s : undefined}` with `cond` false. The key counts differ (3 vs 4), so `sameGuide` returns false, even though the span branch was written to treat undefined spans as equal. As a result, `addGuide` writes a new list and emits a change, `createAddGuideOp` / `createReplaceGuideOp` apply a real change instead of `'noop'`, and history records an empty undo step.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/sameGuide.ts
- size: line
- cause: key-count check counts undefined-valued keys
- confidence: sure

## `siblingIds` includes nodes that move with the selection when the selection holds both a node and its ancestor
- where: packages/guides/src/guides/alignment/sceneBounds.ts:61 (siblingIds)
- scenario: The selection is `[G, c1]`, where `c1` is a child of group `G`. Parents collected are `{null, G}`, so `G`'s other children `c2`, `c3` become targets. A translate moves them along with `G`, but `siblingBounds` / alignment measure them at their pre-drag positions, so equal-spacing and alignment snap against boxes that are moving with the drag. Descendants of moving ids should be excluded too, not just the ids themselves.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/sceneBounds.ts
- size: function
- cause: exclusion checks the id set, not its subtrees
- confidence: likely

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 4 findings, files read: 13 -->
