## A refused command dismisses the palette
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:203 (CommandPalette.run)
- scenario: Open the palette while a selection-dependent command can run, then clear the selection programmatically without changing the action registry. Enter on that command closes the palette and discards the search. The registry rechecks enablement and refuses to run the command. A refused command should leave the palette open.
- evidence: read
- severity: medium
- size: function
- cause: closes before checking the trigger result
- confidence: sure

## A trailing space prevents a kind label from pluralizing
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:26 (pluralize)
- scenario: A canvas describeKind callback returns a label such as `Text box ` from editable display metadata. Selecting two of that kind displays `2 Text box  selected` because the last-word match fails. The summary should say `2 Text boxes selected`.
- evidence: read
- severity: low
- size: line
- cause: word matching runs on an untrimmed label
- confidence: sure

## A CycleButton can lose its control name when its external label is absent
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:78 (CycleButtonInner)
- scenario: A theme switch has aria-label="Theme" and an aria-labelledby reference to a settings heading that is conditionally rendered. While that heading is absent, the internally appended state span still resolves, so the accessible name becomes "Auto — click for Light" and the supplied fallback "Theme" is ignored. The name should still identify the setting.
- evidence: read
- severity: low
- size: function
- cause: appended internal ID defeats native fallback naming
- confidence: sure

## Grouped reorders report indices in the wrong array
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:139 (DataGrid)
- scenario: Pass rows [A1, B1, A2, B2] with groups A and B, and supply onReorder. The grid shows [A1, A2, B1, B2]. Nudging A1 down produces gap 2 relative to the display. Applying gap 2 to the input rows as documented places A1 before A2 again, so the visible row does not move.
- evidence: read
- severity: medium
- size: design
- cause: display-order coordinates forwarded as input-order coordinates
- confidence: sure

## Sorting can turn an already active drag into an invalid reorder
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Start a reorder while unsorted, then use the keyboard to activate a sort header before releasing the pointer. The handles become disabled but the body-owned drag still tracks the newly sorted rows and can call onReorder with an index in sorted order. Sorting should cancel the reorder.
- evidence: read
- severity: medium
- size: line
- cause: refusal is passed to new handles but omitted from the drag hook
- confidence: sure

## A hold applied during a drag leaves the drag preview active
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Begin dragging a row and let the host enter read-only or disabled mode, for example when a background save starts. The ghost, drop marker and edge auto-scroll can continue reacting until release. If the hold clears first, the original press can still commit. The hold should end the reorder from that press.
- evidence: read
- severity: medium
- size: line
- cause: grid hold does not reach the drag hook's reorderRefused option
- confidence: sure

## Returning a column restores a sort that had disappeared
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:115 (DataGrid)
- scenario: Sort by Name, remove Name using a column visibility control, then show it again. The grid goes back to sorting by Name and disables reordering even though the former sort disappeared when the column was hidden.
- evidence: read
- severity: low
- size: function
- cause: invalid sort is masked while retained in state
- confidence: sure

## Moving a group can remount its unchanged rows
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:169 (DataGrid)
- scenario: With a grouped grid and editable cells, focus an uncontrolled input in group A. A data update prepends the first row of a new group, shifting A's group index. React sees A's keyed rows under another implicit group fragment, remounts them, and loses focus and the draft.
- evidence: read
- severity: medium
- size: function
- cause: group arrays have positional identities
- confidence: sure

## A row ID can collide with its group header key
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:171 (DataGrid)
- scenario: Group by a string such as "work" and include a row with the unique ID "group:work", such as the aggregate record for that group. The header and data row become siblings with the same React key, making their identity ambiguous during reconciliation.
- evidence: read
- severity: low
- size: line
- cause: group header and row keys share a namespace
- confidence: sure

## Group headers are marked as column-group headers
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:172 (DataGrid)
- scenario: Group rows by category and navigate the table with assistive technology. Each category label is scoped as a colgroup header although its group consists of rows and there is no corresponding column group. The table should associate the category with its own rows.
- evidence: read
- severity: low
- size: design
- cause: a row grouping is expressed as a column scope
- confidence: sure

## A resizing table leaves the drag ghost's column widths stale
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:18 (DataGridGhost)
- scenario: Begin a drag in a responsive inspector, then resize its split pane. The live headers resize in the same tbody, but the ghost keeps the widths measured on mount and its cells no longer match the live grid.
- evidence: read
- severity: low
- size: function
- cause: width measurements depend only on body identity
- confidence: sure

## Dragging a row mounts a second copy of each custom cell
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:37 (DataGridGhost)
- scenario: A custom cell renders a labelled input with an explicit ID derived from the row ID. Dragging that row mounts another input with the same ID in the portalled ghost. The document then has two ID targets for the live label, even though the ghost is inert. Cell components that register effects also run a second instance.
- evidence: read
- severity: medium
- size: design
- cause: the drag preview mounts live cell content
- confidence: sure

## A cell's media controls can also activate its row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:17 (fromControl)
- scenario: Render an audio or video preview with native controls in a clickable row. A control click retargeted to the media element can bubble as a row click because the selector excludes audio[controls] and video[controls]. Using playback controls should not select or expand the row.
- evidence: read
- severity: low
- size: line
- cause: interactive-target selector omits native media controls
- confidence: likely

## The palette's settings dialog can read one scope and edit another
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:189 (CommandPalette)
- scenario: Mount the palette above two editor scopes, each with its own selection and settings deps. Activate the second editor and choose a settings-bearing command. The list resolves that editor's action and checks its deps through the active registry scope, but the settings form reads values through the palette's ambient dep registry. The form can show outer defaults or another editor's values while an edit invokes the command against the second editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionSettings/useActionSettings.ts
- size: function
- cause: settings reads use ambient deps and invocation uses active-scope deps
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

<!-- done: 14 findings, files read: 19 -->
