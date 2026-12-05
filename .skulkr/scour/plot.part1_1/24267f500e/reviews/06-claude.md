## A drag's preview keeps showing marks the proposed spec drops, and never shows marks it adds
- where: packages/plot/src/editing/dragAction.ts:96 (createPlotDragAction → previewIds)
- scenario: drag a bar on an xychart whose value axis is auto-ranged past a tick boundary; the proposed spec compiles to a different tick count. `previewIds` lists only ids that exist both in the redraw and in the scene, so tick/label/grid marks the new spec no longer has stay on screen at their old poses for the whole drag, and new tick marks appear only on commit. The preview shows an axis that matches neither the old spec nor the one being committed.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/dragAction.ts
- size: function
- cause: preview overrides poses/data of shared ids only; dropped ids not hidden
- confidence: likely

## A whitespace-only title still draws a blank title line and pushes the chart down
- where: packages/plot/src/chartTitle.ts:16 (chartTitle)
- scenario: host passes `data.title = '  '` (e.g. from a form field before `withTitle` ever runs). `if (!title)` is false for a non-empty string, so a blank bold text mark is made and `top` grows by its height + GAP, while `withTitle` and `titleField` treat the same text as no title. Two answers to "is there a title".
- evidence: read
- severity: low
- fix: packages/plot/src/chartTitle.ts
- size: line
- cause: untrimmed check vs trimmed check in withTitle
- confidence: sure

## An inline `measure` prop rebuilds the editing contribution every render
- where: packages/plot/src/PlotView.tsx:54 (Inner)
- scenario: `<PlotView measure={(t, f) => …} />` written inline gives a new function each render; `editing` and `ambient` are memoized on `measure`, so every parent render hands SceneCanvas a fresh ambient contribution (new handle layer, new actions, new bindings) and re-registers them, which can drop an in-flight drag's action mid-gesture if the parent re-renders on `onChange`.
- evidence: read
- severity: low
- fix: packages/plot/src/PlotView.tsx
- size: line
- cause: unstable prop in memo deps; could read via useLatest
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

<!-- done: 3 findings, files read: 12 -->
