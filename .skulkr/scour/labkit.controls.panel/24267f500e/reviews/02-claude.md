## ControlPanel's whole-panel fold ignores `collapsed['']` and `onCollapse`, unlike every other fold
- where: packages/labkit/src/controls/ControlPanel.tsx:282 (PanelBody, `panelFolds`)
- scenario: a lab that remembers folds passes `collapsed={{ '': true, Advanced: false }}` and `onCollapse`, with `title="Wave"` and no `collapsible`/`defaultCollapsed`. Sections fold (sectionFold treats `collapsed`/`onCollapse` as implying folds), but `panelFolds = collapsible ?? defaultCollapsed !== undefined` is false, so the panel draws open with no twisty and the stored `'': true` is never applied. `useCollapse` (ui Properties/collapse.ts:37) and ControlMatrix's MatrixFrame both let a controlled state imply folding. So "does this container fold" gets two different answers: one here, one in useCollapse/sectionFold.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.tsx
- size: line
- cause: fold-implication rule reimplemented without the controlled key
- confidence: likely

## ControlMatrix keeps the popover open on a cell that is no longer drawn after `columns` or `rows` change
- where: packages/labkit/src/controls/ControlMatrix.tsx:121 (ControlMatrix, `target`)
- scenario: a cell in column `looks.window` is open, then the consumer drops that column from `columns` (or drops its row from `rows`). `target` only checks `visible(open.path)` and `matrixTargetAt(schema, …)`, and the schema still has the leaf, so `open` survives. The popover stays up and edits a setting whose cell is gone, anchored to a trigger element that has been unmounted. Expected: close it, the same way an open cell is closed when a `showIf` hides it.
- evidence: read
- severity: low
- size: line
- cause: open-cell validity check ignores columns/rows
- confidence: likely

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 2 findings, files read: 4 -->
