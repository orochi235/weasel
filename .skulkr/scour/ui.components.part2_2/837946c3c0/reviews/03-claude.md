## CommandPalette's hover steals the keyboard highlight when arrow keys scroll the list under a resting pointer
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:127 (PaletteRow onMouseEnter)
- scenario: the pointer rests over the list; the user presses ArrowDown past the visible rows. `PaletteList`'s effect calls `scrollIntoView`, the list scrolls under the motionless pointer, and the browser (Chromium sends a synthetic mouse move after a scroll) fires `mouseenter` on whatever row is now under it. `onHighlight(idx)` sets `picked` to that row, so the highlight jumps back up and Enter runs the row under the mouse rather than the one the arrows reached. Hover should only take the highlight after a real pointer move (for example, track `mousemove` or compare client coordinates).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/CommandPalette.tsx
- size: function
- cause: hover highlights on mouseenter, which scrolling also fires
- confidence: likely

## DataGridRow decides "this click came from a control" with a selector of its own that disagrees with gestures' CONTROL_SELECTOR
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:11 (WIDGET_ROLES / INTERACTIVE / fromControl)
- scenario: a cell holds an inline editor written as `<div contenteditable="">` or `contenteditable="plaintext-only"`, which both count as editable. `INTERACTIVE` lists only `[contenteditable="true"]`, so a click that places the caret also calls `onRowClick`. `@weasel-js/gestures`' `CONTROL_SELECTOR`/`isInControlWithin`, which the same grid's drag (`useReorderDragList`) uses, matches both forms. The two lists also disagree in other places: `label`, `[tabindex]`, `combobox`, `slider` and `textbox` are in this one only. So "a control inside the row" means one thing to the row's click and another to its drag. One shared definition should answer it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/gestures/src/ui/controlTarget.ts
- size: function
- cause: duplicated control selector
- confidence: sure

## The command palette's settings dialog titles a variant entry differently from the row that opened it
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:205 (CommandPalette, PrefsDialog title)
- scenario: an action with `settings` and variants: the row reads `actionItemTitle(item)`, e.g. "New: A4". When the schema has no `name`, the dialog that opens is titled `settingsOf.label`, i.e. "A4", which drops the action's name. The title should come from `actionItemTitle(settingsOf)`, the same as the row.
- evidence: read
- severity: low
- size: line
- cause: two answers for an entry's title
- confidence: sure

## DataGrid draws the drop line for "after an expanded row" between that row and its detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:60 (DataGridRow, `side` / `.dropAfter`)
- scenario: a reorderable grid with `renderDetail`, where the last row is expanded. Dragging below it targets the index after the row, and the drop inserts the row after the pair. But `.dropAfter` puts its inset line on the bottom of the data `<tr>`, which is the seam between the row and its own detail row. The indicator shows the drop landing inside the expanded pair rather than below it. The same happens wherever `dropSide` picks 'after' for an expanded row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/ui/src/components/DataGrid/DataGrid.module.css
- size: function
- cause: indicator drawn on data row, not on the row+detail pair
- confidence: likely

## Files read
packages/ui/src/components/CommandPalette/CommandPalette.tsx
packages/ui/src/components/CommandPalette/index.ts
packages/ui/src/components/CommandPalette/selectionSummary.ts
packages/ui/src/components/CommandPalette/usePaletteItems.ts
packages/ui/src/components/ControlSize/ControlSize.stories.module.css
packages/ui/src/components/ControlSize/ControlSize.stories.tsx
packages/ui/src/components/ControlSize/ControlSize.tsx
packages/ui/src/components/ControlSize/index.ts
packages/ui/src/components/CycleButton/CycleButton.stories.module.css
packages/ui/src/components/CycleButton/CycleButton.stories.tsx
packages/ui/src/components/CycleButton/CycleButton.tsx
packages/ui/src/components/CycleButton/index.ts
packages/ui/src/components/DataGrid/DataGrid.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.tsx
packages/ui/src/components/DataGrid/DataGrid.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 4 findings, files read: 18 -->
