## An open matrix popover outlives its cell when `rows` or `columns` drops it
- where: packages/labkit/src/controls/ControlMatrix.tsx:122 (ControlMatrix)
- scenario: a lab opens a cell's popover, then changes the `rows` or `columns` prop (for example, it filters the rows or switches scope set) so that cell is no longer drawn. The render-time check `open && visible(open.path) ? cellAt(open.path) : undefined` asks only the schema whether the path is visible and resolvable. It never asks whether the path is still one of the drawn `${column.key}.${row.key}` crossings. So the popover stays open, editing a setting with no cell on screen, and it stays anchored to `triggerRef`, whose element has been unmounted. It should close, the way it does when a `showIf` hides the row.
- evidence: read
- severity: low
- size: line
- cause: open-cell validity checks schema, not the drawn rows/columns
- confidence: likely

## Field choices come from the panel's own schema even when rows are aliases into `over`
- where: packages/labkit/src/controls/ControlPanel.tsx:200 (PanelBody); packages/labkit/src/controls/ControlMatrix.tsx:113 (ControlMatrix)
- scenario: a panel or matrix is drawn from a schema of aliases into a preferences schema passed as `over`, and one alias points at a `field` leaf there, a leaf whose value names another setting's config path. Both components fill `FieldChoicesContext` from `useFieldChoicesOf(resolved.group)`, the alias schema. The `field` control then offers the alias schema's keys, such as `grid` and `spacing`, as the paths it may name, not the `over` schema's paths (`view.grid`). Picking one stores a path that does not exist in the schema the value belongs to. The choices should come from the schema the leaf is drawn from: `over` for an alias row.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.tsx, packages/labkit/src/controls/ControlMatrix.tsx, packages/labkit/src/controls/fieldChoices.ts
- size: function
- cause: choices are built from `schema.group` and ignore `over`
- confidence: likely

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 2 findings, files read: 4 -->
