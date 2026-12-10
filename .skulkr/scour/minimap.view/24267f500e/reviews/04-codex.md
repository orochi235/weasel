## Consumed operands enlarge the minimap fit even though they are never painted
- where: packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)
- scenario: A visible consuming mark produces a small intersection from two much larger operands. Both "scene" and "live" fit recursively union the operands' boxes into the result's box, shrinking the displayed intersection. The renderer skips children of a consuming node, so the fit should exclude the operand boxes. A consuming mark on a layer omitted by the minimap can likewise contribute its operands when its subtree should contribute nothing.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: line
- cause: unconditional descent into consumed children
- confidence: sure

## Indicator stroke and dashes change size on a stretched minimap
- where: packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand)
- scenario: A custom fit returns scale { x: 2, y: 4 }. The default 1 px stroke becomes 0.5 world units, so the horizontal edges are 2 px thick while the vertical edges are 1 px thick. The default 2 px dash also becomes 4 px along vertical edges. Both should keep the configured CSS-pixel dimensions.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: function
- cause: x-axis conversion applied to both axes of a world-space stroke
- confidence: sure

## Auto-fit can put visible parallax-layer content entirely outside the minimap
- where: packages/minimap/src/minimapMath.ts:87 (sceneLeafBounds)
- scenario: The only mark spans x=1000 to x=1100 on a layer with parallax { pan: 0 } and the default anchor. In a 100 px minimap the default fit uses scale 0.84 and places the camera near x=990 to frame the mark. The scene renderer gives the mark's plane x=0 at the same scale, so it paints at x=840 to x=924 and the minimap is blank. The fit and renderer need to agree on the coordinate space being framed.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts, packages/minimap/src/MinimapCanvas.tsx, packages/minimap/src/createMinimapContribution.ts
- size: design
- cause: pose boxes and rendered parallax planes use different camera transforms
- confidence: sure

## An unrelated render can drop an unacknowledged wheel zoom step
- where: packages/minimap/src/useMinimapInput.ts:45 (useMinimapInput)
- scenario: A controlled host defers applying onMainViewChange while a user wheels twice. The first sample writes its new view, then an unrelated parent update commits with the old mainView. The hook clears the pending view on that commit, so the second wheel sample applies its factor to the original scale. When the host applies the latest emitted view, the first zoom step is missing. Samples should compound while the controlled camera prop is still the same.
- evidence: read
- severity: medium
- fix: packages/minimap/src/useMinimapInput.ts
- size: function
- cause: pending camera cleared on unrelated commits
- confidence: sure

## A non-finite deep-run count reaches both the property runner and its timeout
- where: packages/minimap/src/pbt.fixture.ts:6 (runs)
- scenario: A fleet job passes WEASEL_PBT_RUNS=1e309. The positive-number check accepts Infinity and sends it to the property runner as numRuns and to Vitest as the timeout. A passing property cannot complete the requested number of cases. The fixture should reject the invalid override or use its default finite count.
- evidence: read
- severity: low
- fix: packages/minimap/src/pbt.fixture.ts
- size: line
- cause: positive check accepts Infinity
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 5 findings, files read: 6 -->
