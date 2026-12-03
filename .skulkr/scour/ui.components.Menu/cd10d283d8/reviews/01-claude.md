## A host redraw of the open menu rebuilds its controller, dropping highlight, open submenu and typeahead, and flushing field drafts mid-edit
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:73 (OpenPanels, controller layout effect)
- scenario: a context menu is open and a `MenuDef` with its id is defined or released (a component calling `useMenus` mounts/unmounts, or passes a new array). `menuHost.changed` (packages/routing/src/menus/menuHost.ts:103) sets `store.open = { ...open, entries }` with the same `seq`, so `<OpenPanels key={open.seq}>` stays mounted but its effect depends on `open` and runs again: `drafts.emit()` commits whatever is half-typed in a number/text row (the field keeps showing the draft and commits again later), the old controller is disposed, and a new one starts with `stack = [null]` (or the first row): a keyboard user loses their place, an open submenu closes, typeahead resets. A redraw should carry the controller's state over (or at most reset what no longer exists), not restart the menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/menu/src/controller.ts
- size: design
- cause: controller keyed on the `open` object identity rather than `seq`
- confidence: likely

## A color row's open picker is tracked by row index, so after entries change it reattaches to a different row
- where: packages/ui/src/components/Menu/MenuPanel.tsx:32 (MenuPanel, `picking` state)
- scenario: a picker is open on color row 3; the panel's entries change while it stays mounted (the root panel is keyed `'root'`, and a host redraw as in the finding above keeps it), e.g. a row is inserted above. `picking === 3` now matches whatever row is at index 3: the picker jumps to another color row and edits that property, or vanishes if row 3 is no longer a color row, and comes back if a color row lands at 3 later. It should follow the entry's `key`.
- evidence: read
- severity: low
- size: function
- cause: state keyed by index instead of entry key
- confidence: likely

## Menu parts are registered by entry key in one map shared across every panel, so two pickers with the same key unregister each other
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:31 (MenuColorValue, Popover ref → `register(e.key, el)`)
- scenario: `picking` is per panel, so a picker opened in the root panel stays open while the user opens a submenu and opens a picker there. Entry keys are only unique within one level; if both rows share a key (e.g. `fill` in the root and in an "Arrange" submenu), the second picker's registration replaces the first in `Panels`' `parts` map, and when either closes its `register(key, null)` deletes the entry for both. A press inside the still-open picker then counts as outside (`isInside` in ContextMenuHost.tsx:107) and dismisses the whole menu. The part key should include the row id (level and index).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx
- size: line
- cause: part key not scoped to its panel
- confidence: likely

## Files read
packages/ui/src/components/Menu/AccessLabel.tsx
packages/ui/src/components/Menu/ContextMenuHost.stories.module.css
packages/ui/src/components/Menu/ContextMenuHost.stories.tsx
packages/ui/src/components/Menu/ContextMenuHost.tsx
packages/ui/src/components/Menu/Menu.module.css
packages/ui/src/components/Menu/MenuColorValue.tsx
packages/ui/src/components/Menu/MenuPanel.tsx
packages/ui/src/components/Menu/MenuRow.tsx
packages/ui/src/components/Menu/MenuValue.tsx
packages/ui/src/components/Menu/index.ts
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx

<!-- done: 3 findings, files read: 16 -->
