## Commands disabled at the last read cannot recover while the palette stays open
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:209 (CommandPalette.run)
- scenario: Open with Undo disabled and create an undoable edit through a host update that does not register an action. Navigate to Undo and press Enter. The cached disabled result short-circuits the live admission check, so Undo stays disabled and does nothing despite now being runnable. Clicking it has the same problem because PaletteRow gates clicks on that snapshot.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: function
- cause: cached presentation state gates live admission
- confidence: sure

## Irregular plurals lose an all-caps kind label's capitalization
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:21 (pluralWord)
- scenario: A selection provider publishes VERTEX as the singular kind name for two nodes. The footer says “2 Vertices selected” because the irregular path retains only initial capitalization. The kind label should retain its all-caps presentation in the plural, “2 VERTICES selected.”
- evidence: read
- severity: low
- size: function
- cause: first-character case check
- confidence: sure

## The grid reports a disclosure as closed while its next press closes it
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:124 (DataGridRow)
- scenario: A controlled grid keeps a row in expandedIds and rowExpandable returns true, but renderDetail temporarily returns null while data reloads. The disclosure says “Show details” and reports aria-expanded=false. Pressing it sends true from Disclosure, but the grid discards that requested state and removes the row from expandedIds. When details arrive they stay closed even though the last press asked to show them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: displayed expansion and toggle state use different predicates
- confidence: sure

## Row activation also fires when a control inside a web component is clicked
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:16 (fromControl)
- scenario: A column's render returns a custom element containing a native button in an open shadow root. Clicking that button triggers its own action and onRowClick or pressExpands, since the click target outside the shadow root is the custom element and closest misses the actual button. The control should own its click just as a native button in the cell does.
- evidence: read
- severity: medium
- size: function
- cause: pointer target is retargeted at the shadow boundary
- confidence: sure

## The reorder ghost reverses columns in a locally right-to-left grid
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:33 (DataGridGhost)
- scenario: Place a reorderable inspector inside a dir=rtl panel of a left-to-right application, with the portal host outside the panel. Grab a row by its right-hand handle. The ghost table inherits the portal host's left-to-right direction and shows its first column on the left, even though its widths were measured in the source table's column order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DragGhost/DragGhost.tsx
- size: line
- cause: portal copies font family but loses local direction
- confidence: sure

## Closing the palette can invalidate an admitted command before it runs
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:210 (CommandPalette.run)
- scenario: A host registers a temporary command while the palette is open and unregisters it when onOpenChange(false) closes the palette. The command passes the live admission check but the queued trigger can run after cleanup and find no registered action. The palette has already closed and the trigger's failure is discarded. The chosen command should run while its registration is valid, or the palette should stay open if admission fails.
- evidence: read
- severity: medium
- size: function
- cause: close and deferred trigger span a registry change
- confidence: sure

## Repeated option values can strand a cycle button
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:62 (CycleButtonInner)
- scenario: A host builds the documented ordered rotation by concatenating a preferred shape with its available shapes, yielding rect, rect, ellipse, and controls value with setState as in CustomOptions. Starting at rect, each ordinary click emits rect and findIndex keeps picking the first rect. The button never advances to ellipse. The rotation needs unique value identities or must advance past duplicate values.
- evidence: read
- severity: low
- size: design
- cause: value-based position cannot distinguish duplicate stops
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

<!-- done: 7 findings, files read: 19 -->
