# Findings: ui.components.Menu

## A color row's picker stays open after the highlight leaves its row, and overlaps a submenu opened beside it
- where: packages/ui/src/components/Menu/MenuPanel.tsx:33 (MenuPanel, `picking` state); packages/ui/src/components/Menu/MenuColorValue.tsx:31 (Popover `isNonModal`)
- scenario: Press a color row: `activate` sets `picking`, and a non-modal popover opens at `placement="end top"`, which is the panel's right edge. Then hover a submenu row lower down, or press a `keepOpen` item. The submenu opens on the same right edge, and the picker is still open over it. The only ways to close the picker are Escape inside it or closing the whole menu. A non-modal React Aria popover ignores outside presses, pressing the row again just calls `setPicking(i)` with the value it already holds, and nothing clears `picking` when `highlight` moves to another row. Expected: the picker closes once the menu moves on (the highlight changes, a submenu opens, or the row is pressed again).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: picking state not tied to highlight
- confidence: likely

## Pointer events inside the portaled color picker run the row's handlers, re-highlighting the row and closing other submenus
- where: packages/ui/src/components/Menu/MenuRow.tsx:72 (MenuRow `onPointerMove`/`onClick`, `common`)
- scenario: React events bubble along the component tree, not the DOM, so pointer events inside the picker popover that `MenuColorValue` portals out of the row still reach the row's `onPointerMove` and `onClick`. With the picker open, hover another row so a submenu opens (see the finding above). Then move the pointer over the picker: each move calls `c.hover(level, i, point)` for the color row, with a point outside the panel. That moves the highlight back to the color row, closes the submenu, and overwrites the controller's `lastPoint`, which its aim-toward-submenu check reads. A click in the picker's field also calls `c.press(level, i)` and `activate(i)`. Expected: interacting with the picker does not drive the menu's hover or press state.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/Menu/MenuColorValue.tsx
- size: line
- cause: portal events bubble through React tree to row handlers
- confidence: likely

## `picking` is a row index, so after the host redraws the menu it can point at a different entry
- where: packages/ui/src/components/Menu/MenuPanel.tsx:33 (MenuPanel)
- scenario: While a picker is open, a menu def with the open menu's id is defined or released. The host's `changed` replaces `open.entries` and keeps the same `seq`. `OpenPanels` rebuilds the controller, but the root `MenuPanel` (key `'root'`) stays mounted and keeps `picking = i`. If row i is now a different color entry, its picker opens, or stays open, editing that entry. If row i is no longer a color row, `picking` lingers and reopens a picker the next time a color entry lands at index i. Expected: picking follows the entry's key, or resets when the entries change.
- evidence: read
- severity: low
- size: line
- cause: index-keyed state across entry changes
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
