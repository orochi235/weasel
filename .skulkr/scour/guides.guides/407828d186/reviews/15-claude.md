## A box lying exactly on a sibling's box counts that sibling's gap as a second equal gap
- where: packages/guides/src/guides/alignment/spacing.ts:180 (equalGaps)
- scenario: Box B is duplicated in place, giving a copy C at the same position, and the user starts dragging C. The targets are L, B and R, so the measured gaps include L→B (size s). Every placement offers that size, and `L + s - bLo` puts C exactly on B. At that spot, C's own gap L→C equals the measured gap L→B: same `min`, `max` and `at`. `referenceGaps` keeps L→B because `hitsStrip` is strict at C's edge (`lo(C) < gap.max - EPS` fails). So `all` holds the same gap twice, and `all.length >= 2` passes. `matchSpacing` then snaps C back onto B within tolerance and returns `gapsX` containing two copies of one gap. The layer draws an "equal spacing" marker where there is only one gap. The same happens with B→R, and on the y axis. It should not count a reference gap identical to one of the box's own gaps, so a lone gap never reads as equal spacing.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: line
- cause: reference and own gaps are combined without `distinctGaps`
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

<!-- done: 1 findings, files read: 13 -->
