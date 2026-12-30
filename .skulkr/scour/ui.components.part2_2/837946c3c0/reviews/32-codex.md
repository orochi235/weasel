## A command disabled when the palette opened stays blocked after it becomes available
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:209 (CommandPalette)
- scenario: Open the palette while Group is disabled for lack of a selection, then select two objects programmatically in the editor while the palette stays open. With the same action registry list, Group keeps its cached disabled state. Enter on Group never calls the live admission check and clicking the row is ignored, so the user has to reopen the palette to run the now-available command.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: function
- cause: cached refusal blocks live admission
- confidence: sure

## Closing the palette can send the chosen command to a different action scope
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:208 (CommandPalette)
- scenario: Two editor scopes register their own implementation of the same command. The open palette admits it in the active editor. A host whose onOpenChange synchronously activates another editor on close causes the queued trigger to resolve the id in that editor instead. The user's choice should apply to the scope that supplied and admitted the row.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: admission and dispatch resolve the active scope at different times
- confidence: sure

## An all-caps selection label becomes mixed case in the plural
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:21 (pluralWord)
- scenario: A selection provider supplies the singular kind label “VERTEX” for two objects to match its canvas labels. The footer reads “2 Vertices selected”, dropping the casing used by the provider and by the one-object summary.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: irregular plural capitalization checks only the initial
- confidence: sure

## A self-referencing CycleButton label announces the option and next step twice
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:85 (CycleButtonInner)
- scenario: A host uses id="theme-toggle" and aria-labelledby="theme-heading theme-toggle" to combine a visible heading with the button's own label. The self-reference already contributes the aria-label containing the current option and next step. Adding the hidden state reference makes the name include that information a second time.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: generated state appended to a label that already references it
- confidence: sure

## Removing reordering during a press lets the old drag revive
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:150 (DataGrid)
- scenario: Begin dragging a row, remove onReorder while the pointer is down, and restore it before releasing. Removing the prop hides the handles and ghost but leaves the table mounted and never sets the hook's refusal flag. The old drag indicators can return and releasing can call the restored callback. Removing the reorder affordance should cancel that press.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: callback removal omitted from drag refusal
- confidence: sure

## Changing a column's rendering under the same id leaves its ghost cell stale
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:239 (DataGrid)
- scenario: In a grid with a toggle for showing names or codes in the same column, change that setting during a drag. The live row switches to codes, but the ghost still shows names because the column ids and count stay the same. DataGridGhost uses that layout string to decide whether to recopy the live cells.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridGhost.tsx
- size: function
- cause: ghost copy invalidation tracks column ids and count only
- confidence: sure

## An empty result list can produce a disclosure and a blank detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:70 (DataGridRow)
- scenario: A grid supplies renderDetail without rowExpandable and returns an array of mapped child elements, with no children for a row with no results. The empty array passes the draws check, so that row offers Show details and opens a blank full-width row. The default disclosure rule calls for a disclosure only when the renderer draws something.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: empty renderable collections treated as visible content
- confidence: sure

## A disclosure that says Show details can send a collapse
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:74 (DataGridRow)
- scenario: A grid supplies rowExpandable for a row whose details arrive asynchronously. The user opens it while renderDetail returns null and the expanded set gains the row id. The disclosure still says Show details and reports aria-expanded=false. Pressing that visible Show details button again removes the id, so the arriving content stays hidden despite the second press asking to show it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: design
- cause: visual disclosure state derived from rendered content while toggling uses the expanded set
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
<!-- done: 8 findings, files read: 19 -->
