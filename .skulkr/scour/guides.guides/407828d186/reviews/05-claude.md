## `siblingBounds` / `worldBoundsOf` measure siblings without stroke, while the kit's own snap sources and `deriveAlignmentGuides`' docs measure drawn boxes
- where: packages/guides/src/guides/alignment/sceneBounds.ts:41 (worldBoundsOf)
- scenario: The guides README describes `siblingBounds` as "the boxes equal spacing measures while some ids move". A consumer that pairs it with `matchSpacing` gets wrong spacing. Suppose two 10-px-stroked siblings stand at x 0..100 and 200..300, and the moving box is measured as drawn (`drawnBoundsOf`, as `derive.ts:21` says the selection is). `siblingBounds` reports the reference gap as 100 when the drawn gap is 90, and the moving box's own gaps are measured from drawn edges, so the box snaps 10 off. Equal-spacing markers then show unequal drawn gaps. The kit's `spacingSnapSource` and `alignmentSnapSource` take siblings through the session's `drawnBox` (`sources/targets.ts:31`), stroke included, so the same question gets two different answers.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/sceneBounds.ts, packages/guides/src/guides/alignment/derive.ts
- size: function
- cause: visual box instead of drawn box
- confidence: likely

## `worldUnionOf` turns into NaN when any box has a coordinate that is not finite
- where: packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldUnionOf)
- scenario: Suppose one of `ids` has a pose with a NaN or Infinity coordinate. `worldBoundsOf` passes that box through, and `unionAabb` returns a NaN or infinite union for the whole set. `deriveAlignmentGuides` and `matchSpacing` skip such boxes (`isFiniteBox`), so the readers in this one area disagree about whether the box counts.
- evidence: read
- severity: low
- size: line
- cause: missing isFiniteBox filter
- confidence: likely

## `sameGuide` treats an explicit `span: undefined` as different from an absent span
- where: packages/guides/src/guides/sameGuide.ts:6 (sameGuide)
- scenario: Take `addGuide({ id, axis, offset, span: undefined })` when the store already holds `{ id, axis, offset }`. The key counts differ (4 vs 3), so `sameGuide` returns false. The store writes a new list, re-renders and notifies `subscribe`, and `createAddGuideOp` or `createReplaceGuideOp` records a real undo step that changes nothing. The `span` branch already treats an absent span and an undefined one as equal, so the key-count check contradicts it.
- evidence: read
- severity: low
- size: line
- cause: key count compares an undefined-valued key as present
- confidence: sure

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

<!-- done: 3 findings, files read: 13 -->
