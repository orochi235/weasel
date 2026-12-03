## A color row's picker cannot show the browser's context menu: the panel's onContextMenu reaches it through the portal
- where: packages/ui/src/components/Menu/MenuPanel.tsx:85 (MenuPanel, `onContextMenu`)
- scenario: open a menu with an editable color row, press it so `MenuColorValue` opens its `Popover` with the `ColorField`, and right-click the hex input to paste. The popover sits outside the panel in the DOM, but React bubbles synthetic events along the component tree, so the `contextmenu` reaches the panel's `onContextMenu`, which calls `preventDefault()`. No native menu appears, so right-click paste and copy don't work in the picker's text field. Only the panel's own rows should be suppressed (for example, check `e.currentTarget.contains(e.target)` the way `onKeyDown` already does for Enter).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: line
- cause: React portal bubbling not filtered by DOM containment
- confidence: likely

## A submenu panel is placed once and never follows its parent row when the parent panel moves or scrolls
- where: packages/ui/src/components/Menu/MenuPanel.tsx:131 (usePlacement)
- scenario: a submenu is open, and its parent panel then re-places itself because its own size changed. Its `watchResize` fires when a number row's value widens it, and `placeMenu`/`placeSubmenu` can flip or shift it against the viewport edge. Scrolling a tall parent panel (`overflow-y: auto`; a wheel inside the menu does not dismiss) also moves the row. Either way the row the submenu hangs from moves while the submenu stays put. `place` runs only on mount and on the submenu's own resize, so the submenu ends up detached from its row or overlapping the parent. The controller's `setPanel` rect for the diagonal allowance also goes stale. The submenu should be placed again when the parent row's rect changes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: placement keyed only to own resize, not parent movement
- confidence: likely

## When the host redraws the open menu (same seq, new entries), its controller is rebuilt: highlight and submenu are lost, and field drafts are committed mid-edit
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:73 (OpenPanels, controller layout effect)
- scenario: `createMenuHost`'s `changed` (packages/routing/src/menus/menuHost.ts:103) swaps `store.open` for `{ ...open, entries }` without changing `seq` whenever a def with the open menu's id is defined or released while the menu is open. For example, a second `useMenus` contributing to the same id mounts or unmounts, or its defs array changes identity. `OpenPanels` keeps its key, but its layout effect depends on `open`. So it runs `drafts.emit()`, which writes whatever is half-typed in a number or text row through `set` while the user is still typing. It then disposes the controller and creates a new one: the stack goes back to `[null]` (or the first row), any open submenu closes, and the keyboard highlight is lost. A redraw should carry the controller's state over, or only swap its entries.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/menu/src/controller.ts
- size: design
- cause: controller identity tied to the `open` object, not `open.seq`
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
