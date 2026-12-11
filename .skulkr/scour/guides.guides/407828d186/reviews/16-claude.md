# Findings: guides.guides

## siblingIds counts an ancestor of a moving node as a sibling, so a mixed-level selection snaps to its own old position
- where: packages/guides/src/guides/alignment/sceneBounds.ts:69 (siblingIds)
- scenario: select root node A and node C, which is a child of root group B (ids = [A, C]). `parents` = {null, B}. Under `null` the loop lists B: B is not in `moving`, because `withDescendants` collects only descendants of the ids and never their ancestors. `siblingBounds` then returns B's drawn box, which includes C where it stands before the drag. Alignment and equal-spacing snaps (`deriveAlignmentGuides`, `matchSpacing`) then offer lines and gaps measured from the selection's own starting position, and the box is pulled back toward where it started. An ancestor of any id should be left out, just as its descendants are.
- evidence: read
- severity: medium
- size: function
- cause: moving set holds descendants but not ancestors
- confidence: likely

## Gap labels are filled with `gapColor`, but the option docs say they take `color`
- where: packages/guides/src/guides/layer.ts:117 (createGuidesLayer draw)
- scenario: `createGuidesLayer({ color: 'blue', gapColor: 'red' })`. The doc on `color` says "Stroke color, and the gap labels' fill", and the doc on `gapColor` says only "Gap marker color". The code passes `gapColor` as the label fill to `measuredSegmentCommands`, so the labels come out red rather than the blue the docs promise. Either the code or the docs must change so the two agree.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: line
- cause: doc and code disagree on label fill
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

<!-- done: 2 findings, files read: 13 -->
