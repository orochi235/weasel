## The command palette runs an action before the user completes a click
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)
- scenario: Press the primary mouse button on Delete, then drag outside the row and release to cancel the click. The action has already run and the palette has closed on the initial press. Activation should wait for a completed click, which should also work when assistive technology dispatches a click directly.
- evidence: read
- severity: medium
- size: line
- cause: activation on mouse down
- confidence: sure

## The selection footer mispluralizes common custom kind labels
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:6 (pluralize)
- scenario: A hierarchy editor supplies the singular kind label “child” for two selected nodes. The footer reads “2 childs selected” where it should read “2 children selected.”
- evidence: read
- severity: low
- size: function
- cause: suffix-only English pluralization
- confidence: sure

## An initially open command palette misses actions registered on mount
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:34 (usePaletteItems)
- scenario: Mount a fresh ActionsProvider with a sibling component that registers Group via useAction and a palette with open={true}. The palette reads the empty registry during render, Group registers in an effect, and the palette stays empty until closed and reopened. The initial opening should show the actions registered by that mount.
- evidence: read
- severity: medium
- size: function
- cause: initial snapshot precedes registration effects
- confidence: sure

## The palette disables variants that pass their required world point
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:53 (usePaletteItems)
- scenario: A “Move to origin” variant passes { world: { x: 0, y: 0 } } and its action's enabled predicate requires the second argument, the world point. The palette passes undefined there and disables the variant, while ActionsRegistry.trigger derives the point from the same params and allows it.
- evidence: read
- severity: medium
- size: line
- cause: world point omitted from enablement check
- confidence: sure

## CycleButton changes values inside a read-only scope
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:67 (CycleButtonInner)
- scenario: Put a shape CycleButton inside a read-only property panel and click it. With no pressed prop, the underlying Button treats itself as an action button and invokes onChange. The displayed setting should remain unchanged while the scope is read-only.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx, packages/ui/src/components/Tooltip/buttonTooltip.tsx
- size: function
- cause: value control delegated as an action button
- confidence: sure

## The ColorMode story updates its readout without switching its theme
- where: packages/ui/src/components/CycleButton/CycleButton.stories.tsx:20 (ColorMode render)
- scenario: Click the advertised theme switch to change from Dark to Light. The hook updates the readout, but its resolved mode is never passed to a ThemeProvider, so the preview keeps its existing colors.
- evidence: read
- severity: low
- size: function
- cause: resolved mode used only in readout
- confidence: sure

## A drag started before the grid becomes read-only can still reorder rows
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)
- scenario: Start dragging a row, let an external update set readOnly or disabled, then drop over another row. New handle presses are blocked, but the active drag still calls onReorder on release. The grid promises that rows cannot move while held.
- evidence: read
- severity: medium
- size: line
- cause: reorder callback bypasses current hold
- confidence: sure

## Clicking a portaled cell control also activates the grid row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:19 (fromControl)
- scenario: Render a cell button with a React portal containing a popup button, then click that popup button. React bubbles the click to the row, but the row's DOM does not contain the popup button, so fromControl returns false and onRowClick fires along with the popup action.
- evidence: read
- severity: medium
- size: line
- cause: portal event mistaken for a row click
- confidence: sure

## Disabled grid buttons stay focusable without announcing the hold reason
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:33 (DataGridHead)
- scenario: Disable a grid with disabledReason="Loading" and tab to its sort button. It remains reachable and announces disabled, but it has no aria-describedby linking it to “Loading.” The disclosure and reorder buttons have the same gap because the grid suppresses their own copies of that reason without passing the grid's description ID.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
- size: function
- cause: shared description omitted from button targets
- confidence: sure

## Expanded detail support can crash rendering on a string row ID
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:159 (DataGrid)
- scenario: Derive a row ID by truncating a user label with slice(0, 1), starting with an emoji. The resulting string holds a lone surrogate, and enabling renderDetail makes encodeURIComponent throw URIError even while the detail is collapsed. The row ID should work as a key and as the source of a safe disclosure ID.
- evidence: read
- severity: low
- size: line
- cause: URI encoder rejects lone surrogates
- confidence: sure

## Grid styles turn headers in nested detail tables into sticky grid headers
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:30 (.table th)
- scenario: Render a plain HTML table in an expanded detail row and scroll the inspector. The inner table headers also receive position: sticky, top: 0 and z-index: 1 from the outer DataGrid and can stick over the outer header. Only the grid's own headers should receive its sticky positioning.
- evidence: read
- severity: low
- size: line
- cause: unscoped descendant header selector
- confidence: sure

## The mixed-controls example discards changes to Width
- where: packages/ui/src/components/ControlSize/ControlSize.stories.tsx:29 (Controls)
- scenario: Replace Width's 120 with 80 and commit. The UnitField reports the edit to a no-op callback and its controlled value stays at 120. The example presents it as an editable field alongside Count, whose edits persist.
- evidence: read
- severity: low
- size: function
- cause: controlled field without a state update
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
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 12 findings, files read: 18 -->
