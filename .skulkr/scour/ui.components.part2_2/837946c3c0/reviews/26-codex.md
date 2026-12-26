## Selecting multiple quiz objects produces “quizes”
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:20 (pluralWord)
- scenario: A selection provider labels each of two selected quiz objects with the singular kind "quiz". The footer says "2 quizes selected" instead of "2 quizzes selected".
- evidence: read
- severity: low
- fix: —
- size: line
- cause: generic z suffix skips consonant doubling
- confidence: sure

## Grouped reordering reports the wrong insertion index
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:141 (DataGrid)
- scenario: Input rows are A1, B1, A2, grouped by letter. The grid displays A1, A2, B1. Alt+Down on A1 emits gap 2, the gap after A2 in the displayed list. A consumer applying that gap to the documented input order cuts A1 and inserts it after B1, leaving A1 before A2 on screen.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: displayed gap passed through as input gap
- confidence: sure

## Changing sort or hold during a drag leaves the reorder gesture active
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Begin moving a row, then sort using a keyboard-focused header while the pointer is held. The handles become disabled but the ghost stays active, and pointer release can call onReorder using positions in the now-sorted list. Switching to disabled or read-only likewise leaves the ghost and drop marker active, even though the callback gate suppresses the edit while held.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: reorderRefused omitted from drag options
- confidence: sure

## A previous sort returns when its unavailable column comes back
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:115 (DataGrid)
- scenario: Sort by Name, hide the Name column, reorder the now-unsorted table, then show Name again. Its old direction silently returns and reorders the display, although removing or disabling a sortable column is supposed to take its sort with it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: invalid sort masked without clearing stored sort
- confidence: sure

## The drag ghost mounts a second copy of the live cell controls
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:36 (DataGridGhost)
- scenario: A reorderable grid renders a labeled input in a cell, with its id derived from the row id. Dragging that row mounts another input with the same id. The ghost's inert attribute blocks interaction but does not remove duplicate ids or stop a custom cell component's effects and subscriptions from running twice during the drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: design
- cause: ghost reuses interactive cell renderer
- confidence: sure

## Group headings are marked as column headings across the table
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:172 (DataGrid)
- scenario: Group rows into Chrome and Tool. Their headings use scope="colgroup", even though each labels successive rows, all in one tbody. The markup cannot associate those headings with their own row groups, so screen reader table navigation lacks the intended group context.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: row grouping represented as column grouping
- confidence: sure

## Row activation also fires when a cell consumes a click
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:95 (DataGridRow)
- scenario: A clickable grid cell embeds a custom editor surface that handles a click and calls preventDefault, without stopping propagation. Clicking the editor still activates or expands the row if the editor surface does not match the selector. A consumed click should not invoke a second action on the row.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: defaultPrevented is ignored
- confidence: sure

## Expandable rows can announce an open disclosure with no detail
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:70 (DataGridRow)
- scenario: A row can fetch details, so rowExpandable returns true, but renderDetail returns null until the data arrives. Clicking its disclosure announces expanded and changes the label to Hide details, though no detail row or controlled element exists. The open announcement and visible detail should agree.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: expanded state and rendered detail use different tests
- confidence: sure

## Palette settings can show values from a different scope than they edit
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:189 (CommandPalette)
- scenario: Put the palette at a workspace ActionsProvider and activate a canvas child scope whose settings-bearing action reads a canvas-local dep. The entry is enabled using the canvas scope, but the form reads deps through useActionSettings at the palette's location. It opens with workspace values or an empty read, then sends edits through the registry to the canvas. The same scope should supply the read and the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionSettings/useActionSettings.ts
- size: function
- cause: settings reads bypass the registry's active scope
- confidence: sure

## The palette closes even when the action declines to run
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:205 (CommandPalette)
- scenario: Open the palette with a selection, then let the host remove the selected object while it is open. The palette intentionally keeps its enabled snapshot. When the user presses Enter on Delete, trigger rechecks current eligibility and can return false, but the palette has already closed without running anything or showing the refusal.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional dismissal before invocation result
- confidence: sure

## A temporarily missing label leaves CycleButton named only for its state
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:78 (CycleButtonInner)
- scenario: A toolbar renders a CycleButton with aria-label="Theme" and aria-labelledby pointing at a label that mounts later. The generated state span already resolves, so aria-labelledby takes precedence and the name becomes "Auto — click for Light", losing "Theme" until the external label mounts.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: appended state ID suppresses the fallback name
- confidence: sure

## The drag ghost retains obsolete column widths after the grid resizes
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:18 (DataGridGhost)
- scenario: Start dragging in a resizable inspector, then resize the containing panel or update the columns while the drag is in progress. The header cells reflow but the same tbody remains mounted. The ghost continues drawing the old widths on subsequent pointer moves because its measurement is keyed only to the tbody reference.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: layout measurement cached by element identity
- confidence: sure

## A disabled nested grid still receives enabled hover styling
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:119 (clickable hover rule)
- scenario: Render a disabled DataGrid with onRowClick inside an enabled DataGrid's detail row. The inner rows retain the clickable class for disabled styling. Hovering one still paints its cells with the enabled hover background because the outer enabled grid matches the ancestor selector.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hover selector matches across nested grid roots
- confidence: sure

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
packages/ui/src/components/DataGrid/DataGridGhost.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 13 findings, files read: 19 -->
