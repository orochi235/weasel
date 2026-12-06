## Default plot frame ignores the root's rotation and scale, so handles and drags land wrong on a rotated plot
- where: packages/plot/src/editing/handleLayer.ts:42 (plotOrigin), :55 (createPlotFrame)
- scenario: a plot root (or an ancestor group) carries a `rotation` in its RectPose — e.g. rotated with the `edit` preset that PlotView mounts. Marks render rotated with their parent, but `fromPlot`/`toPlot` only translate by the world pose's `x, y`, so every handle region sits at the unrotated position and a drag reads the pointer in unrotated coordinates; the value moves the wrong way or the handle cannot be grabbed. Should map through the root's full world transform (rotation about its center, any scale).
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: frame is translation-only
- confidence: likely

## Drag preview never shows marks the proposed spec adds, and keeps marks it drops
- where: packages/plot/src/editing/dragAction.ts:96 (previewIds)
- scenario: a drag whose proposed spec changes the set of mark keys (a gantt task label switching side, a value crossing a threshold that adds or removes a label/tick) — `previewIds` keeps only ids already in the scene, so new marks are missing from the preview, and marks absent from `shown` keep drawing at their pre-drag pose until commit. Preview should hide dropped ids (or the commit visibly jumps).
- evidence: read
- severity: low
- size: function
- cause: preview limited to existing ids, no hide for removed ones
- confidence: likely

## A whitespace-only title is drawn and given room, though every edit path treats it as no title
- where: packages/plot/src/chartTitle.ts:16 (chartTitle)
- scenario: `data.title = '   '` (from props or a host's schema write bypassing `withTitle`) → `!title` is false, so an empty-looking bold mark is made and the chart starts `CHART_PAD + height + GAP` down; `withTitle`/`titleField` trim and would drop it. Two answers to "is there a title"; chartTitle should test `title?.trim()`.
- evidence: read
- severity: low
- size: line
- cause: untrimmed emptiness test
- confidence: sure

## foldPlotText compares typed text against a compile at the default measure, not the view's
- where: packages/plot/src/editing/textEdit.ts:28 (compiledText)
- scenario: PlotView with a custom `measure` compiles its marks with it, but `compiledText` recompiles with `textMeasure` to find what the mark showed. Any kind whose mark keys or text depend on measured layout (label placement, ticks chosen by room) can then miss the key or compare the wrong text, so an unreadable edit is not undone (mark keeps the bad text) or a no-op is undone. Measure should come from the caller (as `commitPlotToScene` takes it).
- evidence: read
- severity: low
- fix: packages/plot/src/editing/textEdit.ts, packages/plot/src/PlotView.tsx
- size: function
- cause: hard-wired textMeasure
- confidence: likely

## PlotView rebuilds its editing contribution on every render when `measure` is passed inline
- where: packages/plot/src/PlotView.tsx:54 (Inner)
- scenario: `<PlotView measure={(t, f) => …} />` → `measure` is a new function each render, so `editing`, `ambient` and the handle layer are recreated and re-registered on every parent render, including mid-drag re-renders from `onChange`; the active action/layer identity churns. Should hold measure via a ref (`useLatest`) or document identity stability.
- evidence: read
- severity: low
- size: line
- cause: memo keyed on callback identity
- confidence: likely

## plotHandleScratchOf throws on a null payload
- where: packages/plot/src/editing/handleLayer.ts:38 (plotHandleScratchOf)
- scenario: called with a hit whose `payload` is `null` (any affordance bound with `initialScratch: null`, or a host reusing the action on another target) → `p !== undefined` passes and `p.rootId` throws TypeError instead of returning `null`.
- evidence: read
- severity: low
- size: line
- cause: undefined-only guard
- confidence: sure

## Handle regions recompute world poses per handle and corner on every hit query, ignoring the point
- where: packages/plot/src/editing/handleLayer.ts:107 (handleAffordance), :42 (plotOrigin)
- scenario: `regionsAt` is `regions`, which walks every plot, every mark and calls `worldPoses(scene,'document')` afresh for each handle and each of a box's four corners, on each pointer move/hit test. A chart with hundreds of marks does thousands of world-pose builds per pointer move. Should compute the origin once per root and filter by the point.
- evidence: read
- severity: low
- size: function
- cause: per-call worldPoses, unfiltered regionsAt
- confidence: likely

## Files read
packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts
packages/plot/src/editing/createPlotEditingContribution.ts
packages/plot/src/editing/dragAction.ts
packages/plot/src/editing/editors.ts
packages/plot/src/editing/handleLayer.ts
packages/plot/src/editing/lists.ts
packages/plot/src/editing/schemaKit.ts
packages/plot/src/editing/schemaTypes.ts
packages/plot/src/editing/schemas.ts
packages/plot/src/editing/textEdit.ts

<!-- done: 7 findings, files read: 12 -->
