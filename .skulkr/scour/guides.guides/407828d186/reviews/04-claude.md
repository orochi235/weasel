## siblingBounds/worldBoundsOf measure boxes without stroke, so they disagree with the stroked box the selection is measured by
- where: packages/guides/src/guides/alignment/sceneBounds.ts:41 (worldBoundsOf)
- scenario: a consumer pairs `matchSpacing(drawnBoundsOf(selection), siblingBounds(scene, ids), …)`, as the README row and `siblingBounds`' doc ("what an equal-spacing snap measures gaps between") invite. Siblings with a 4px stroke are measured by their geometric box (`visualBoundsViaDescriptor`), while the moving box includes its stroke. Every gap between siblings then measures 4px wider than the visible gap, and an "equal" snap leaves the moving box's visible gap 2–4px off from the reference. derive.ts's doc says targets must be `drawnAabbOf` boxes for the two to agree, and the package's own snap sources use `q.drawnBox` (sources/targets.ts:31), so the package gives two different answers for "a sibling's box".
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/sceneBounds.ts
- size: function
- cause: geometric box used where the drawn (stroked) box is meant
- confidence: likely

## Gaps whose neighbors tie only within float noise are not all found, contrary to the "every one tied" contract
- where: packages/guides/src/guides/alignment/spacing.ts:66 (measureGapSpans), also :184 (ownGaps)
- scenario: box A at x 0–50. To its right are two boxes stacked vertically, both overlapping A's y range: B with lo 100 and C with lo 100.0000000001 (rotated or transformed poses commonly produce this kind of noise). The tie test is exact `===`, so only B becomes `nearest`. C sits outside the A–B strip by 1e-10, so it does not block, and the A–C gap is never measured. Which of the two counts depends on sub-EPS noise, although every other comparison in the file treats values within EPS as equal. The same exact `=== L`/`=== R` test in ownGaps drops one of the box's own gaps.
- evidence: read
- severity: low
- size: line
- cause: exact equality where the file's EPS tolerance is meant
- confidence: sure

## Identical stacked targets duplicate gaps, and a duplicated own gap passes the "only gap of that size" guard
- where: packages/guides/src/guides/alignment/spacing.ts:166 (equalGaps), :190 (ownGaps), :70 (measureGapSpans)
- scenario: two siblings with identical bounds (a shape and a copy pasted in place). Both tie as the nearest neighbor and neither blocks the other's strip. measureGapSpans emits each gap twice, and ownGaps returns the box's single real gap twice. `all.length < 2` is meant to reject a gap that is the only one of its size. With one real gap counted as two, `hasGap` holds, so in matchSpacing's re-check loop a snap whose spacing the other axis's move has broken is kept, and the markers draw twice.
- evidence: read
- severity: low
- size: function
- cause: gaps not deduplicated by geometry
- confidence: likely

## siblingIds returns nodes that move with the selection when the selection holds both a group and its child
- where: packages/guides/src/guides/alignment/sceneBounds.ts:59 (siblingIds)
- scenario: ids = [group G, child C of G]. Parents = {parent(G), G}, so C's siblings (G's other children) come back as targets. They translate with G, so alignment and spacing snap to boxes that are moving with the subject and still sit at their pre-drag positions. Descendants of a moving id should be excluded.
- evidence: read
- severity: low
- size: function
- cause: moving set not closed over descendants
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
