## Click-only activation cannot run a palette result
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)
- scenario: A screen reader activates an enabled option by dispatching a click without a mouse press → the action never runs. A physical mouse press runs the command even if the user drags away before releasing to cancel the click.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activation bound to mouse down
- confidence: sure

## Replacing the dependency provider changes availability in an open palette
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:56 (usePaletteItems)
- scenario: Keep the actions registry and palette open while replacing the dependency registry with one whose rule context disables a previously enabled action → its row changes availability mid-session despite the documented snapshot on open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live dependency registry in snapshot memo
- confidence: sure

## Selection summaries misspell common irregular plurals
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:6 (pluralize)
- scenario: A host publishes two scene nodes of kind `axis` → the footer reads “2 axises selected” instead of “2 axes selected.”
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix-only inflection
- confidence: sure

## Changing a container from inherited to explicit sizing remounts its controls
- where: packages/ui/src/components/ControlSize/ControlSize.tsx:46 (withControlSize)
- scenario: Type into an uncontrolled Input in a Bar and then set the Bar's size to `sm` → inserting a provider above the Bar remounts the Input, resets its value, and drops focus. A size change should resize the existing controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional provider changes subtree identity
- confidence: sure

## CycleButton changes its value inside a read-only scope
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:75 (CycleButtonInner)
- scenario: Put a theme CycleButton with a saving onChange inside a ReadOnly scope → a click still saves the next preference. ButtonTooltip treats it as an action button because CycleButton does not mark that it changes a value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx, packages/ui/src/components/Tooltip/buttonTooltip.tsx
- size: function
- cause: value control inherits action-button read-only behavior
- confidence: sure

## A drag started before the grid becomes held can still reorder rows
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)
- scenario: Start dragging a handle, then let an async save mark the grid read-only or disabled before pointer release → the active pointer session still calls the live `onReorder` and can move rows while the grid refuses new drags.
- evidence: read
- severity: medium
- fix: packages/ui/src/useReorderDragList.ts
- size: function
- cause: hold checked at handle entry only
- confidence: sure

## Clicking a cell's portaled controls also activates the row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:19 (fromControl)
- scenario: Put a Select in a clickable row and pick an option in its portaled popup → React bubbles the option click to the row, but the DOM containment check rejects the option as a cell control, so picking it also calls `onRowClick`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM containment used to classify React portal events
- confidence: sure

## A disclosure reports an expanded row that does not exist
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:100 (DataGridRow)
- scenario: A detail renderer returns `null` for rows with no extra data and leaves `rowExpandable` at its default → pressing Show details changes the name to Hide details and announces an expanded state even though no detail row exists.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disclosure state ignores rendered detail availability
- confidence: sure

## Holding a row activation key repeats the row action
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:82 (DataGridRow)
- scenario: Focus a row and hold Space in the ClickToExpand story → every repeated keydown toggles the detail, so the final state depends on the system's repeat rate and how long the key was held. A single Space press should toggle once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated keydown events activate the row
- confidence: sure

## A focusable disabled sort button omits the reason it is disabled
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:33 (DataGridHead)
- scenario: Set `disabled` and `disabledReason="Loading"`, then tab to Name sort → the button remains focusable and announces its disabled state, but its accessible description omits Loading. The disabled row receives the same reason through `hold.focus`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sort button receives hold state without reason association
- confidence: sure

## A cell class also styles its column header
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:29 (DataGridHead)
- scenario: Give a column a class that colors cells red to flag a validation error → the header gets the same error styling even though the option is documented as a class on the column's body cells.
- evidence: read
- severity: low
- fix:
- size: line
- cause: body cell class reused on header
- confidence: sure

## Leading header cells scroll away from the sticky header
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:64 (.handleCol and .detailCol)
- scenario: Scroll a tall reorderable or expandable grid in an overflow pane → the data headers stay pinned while the leading header cells scroll away, leaving uncovered strips where the body handles and disclosure controls pass through the header.
- evidence: read
- severity: low
- fix:
- size: line
- cause: relative positioning overrides sticky positioning
- confidence: sure

## Action settings open before the controlled palette closes
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:227 (CommandPalette)
- scenario: A host commits `open=false` after a deferred update, and the user chooses an action with settings → the preference dialog is mounted open immediately while the palette's own modal is still open. The settings dialog should wait for the host to close the palette.
- evidence: read
- severity: low
- fix:
- size: line
- cause: settings dialog is gated by action selection alone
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

<!-- done: 13 findings, files read: 18 -->
