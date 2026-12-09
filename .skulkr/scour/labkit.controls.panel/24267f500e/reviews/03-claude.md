## The matrix popover stays open on a column that has been removed from `columns`
- where: packages/labkit/src/controls/ControlMatrix.tsx:118 (ControlMatrix)
- scenario: a cell in column B is open, and the caller re-renders with `columns` that no longer contain B (for example, a scope list that changes when a scope is deleted from inside the popover). `target` is looked up by `open.path` alone through `matrixTargetAt(schema, …)`, which only checks the schema, so it still resolves. The popover stays open and keeps editing `B.<row>`, a column the table no longer draws. `triggerRef` still points at the unmounted cell button, and the inherit hint is computed from the stale `open.column`. The popover should close once its column is no longer in `columns`.
- evidence: read
- severity: low
- size: line
- cause: open-cell validity check ignores `columns`
- confidence: likely

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 1 findings, files read: 4 -->
