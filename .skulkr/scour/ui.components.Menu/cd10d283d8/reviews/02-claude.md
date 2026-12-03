## An open submenu is never re-placed when its parent panel scrolls or moves
- where: packages/ui/src/components/Menu/MenuPanel.tsx:140 (usePlacement)
- scenario: a root menu long enough to hit `max-height: 100vh` scrolls (wheel inside the panel is "inside", so it does not dismiss) while a submenu is open, or the parent panel re-places itself after a row's value widens it. The submenu was placed once from `parentRow()` at mount and re-placed only by `watchResize` on its own element, so it stays where the row used to be, detached from it; the controller's `setPanel` rect for the parent is also stale, so `headingIntoChild`'s diagonal grace aims at the wrong place. It should follow the row it hangs from (re-place on the parent panel's scroll and on the parent's placement).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: placement triggered only by own resize
- confidence: likely

## Two open color pickers whose rows share a key overwrite each other's menu-part registration
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:33 (MenuColorValue), packages/ui/src/components/Menu/ContextMenuHost.tsx:106 (registerPart)
- scenario: parts are keyed by `e.key`, which is unique only within one level. A color row's picker is non-modal and stays open while the reader opens a submenu; if that submenu has a color row with the same key and its picker opens too, the second registration replaces the first, and when either closes `registerPart(key, null)` deletes the survivor. A press inside the still-open picker is then "outside" and dismisses the whole menu. Keying by the row id (`rowId`, already passed in) would make each part distinct.
- evidence: read
- severity: low
- size: line
- cause: part key not unique across levels
- confidence: likely

## With `takeFocus` false, "focus already inside the menu" only counts a panel element, not a field or picker inside it
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:115 (Panels, `focusable`)
- scenario: a silently opened menu (`useMenuTrigger().show(..., true)`) where the reader has moved focus into a number/text row's field or a color picker: `document.activeElement.id` is the field's (`…-field`) or the picker's, not `${idBase}-panel-N`, so `focusable` is false and a submenu opened from there never takes focus, contrary to the documented "takes focus only once focus is already inside the menu". `useMenuTrigger`'s own `inMenuOf` answers the same question correctly (walking `closest('[role="menu"]')` and `MENU_PART_OF`), so the two places decide "focus is in the menu" differently.
- evidence: read
- severity: low
- size: line
- cause: id-prefix test instead of containment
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
