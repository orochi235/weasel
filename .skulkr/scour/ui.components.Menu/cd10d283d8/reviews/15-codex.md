## Activating a link from a popout navigates the opener
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:17 (linked)
- scenario: Open a link menu in a popout and activate an href row with Enter or an unmodified click. The controller assigns the ambient window's location, so the opener navigates instead of the window displaying the menu.
- evidence: read
- severity: medium
- size: function
- cause: ambient navigation window
- confidence: sure

## The keyboard context-menu fallback misses events in popouts
- where: packages/ui/src/components/Menu/useContextMenu.ts:33 (watchMenuKeys)
- scenario: In a WebKit popout, Shift+F10 on a target using useContextMenu dispatches a plain MouseEvent in the popout. The ambient window never observes the keydown or contextmenu, so the menu can open with pointer behavior and no initial highlight.
- evidence: read
- severity: medium
- size: design
- cause: global keyboard tracking across windows
- confidence: sure

## Moving a submenu row during a redraw ends an in-progress edit
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:180 (Panels)
- scenario: With a text field focused in an open submenu, redraw the same menu with an extra item before the submenu. The controller carries the submenu by row key, but its React panel key changes with the row index. The field unmounts, commits its draft through cleanup, and loses focus instead of continuing the edit.
- evidence: read
- severity: medium
- size: function
- cause: panel keyed by row index
- confidence: sure

## Scrolling inside a shadow root leaves a button menu behind
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:73 (useMenuTrigger)
- scenario: Scroll a container inside the same shadow root as an open MenuButton. Its element scroll event stays in the shadow root, so the window capture listener never remeasures the button and the open menu stays at its old client position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: window-only scroll observation
- confidence: sure

## Submenus stay open at stale positions on shadow-root scroll
- where: packages/ui/src/components/Menu/MenuPanel.tsx:184 (usePlacement)
- scenario: In a shadow root, scroll a menu panel with an open submenu until the parent row leaves the visible panel. The panel's box size is unchanged and its scroll event stays in the shadow root. The submenu is neither repositioned nor collapsed.
- evidence: read
- severity: medium
- size: function
- cause: window-only scroll observation
- confidence: sure

## A picker dismissed by disabling its row reopens when the row is enabled
- where: packages/ui/src/components/Menu/MenuPanel.tsx:58 (MenuPanel)
- scenario: Open a highlighted color row's picker, redraw the same open menu with that row disabled, and then enable it again. MenuColorValue removes the picker while disabled, but the panel keeps the picking key because the highlighted key never changed. The picker reappears without another activation.
- evidence: read
- severity: medium
- size: line
- cause: picker state ignores lost editability
- confidence: sure

## A modified release resolves relative links against the wrong document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:105 (MenuPanel)
- scenario: Show a menu bar in a popout with a different URL base, press its title and Ctrl-release over a relative link. The armed release opens the URL relative to the ambient document, whereas a native modified click resolves it relative to the anchor's document.
- evidence: read
- severity: medium
- size: line
- cause: ambient window for modified release
- confidence: sure

## A wide value can push a row's label out of sight
- where: packages/ui/src/components/Menu/Menu.module.css:20 (.row)
- scenario: Set a long unbroken label on an item with a long formatted shortcut, or show a long fit-width number value, in a narrow embedded viewport. The auto value column can consume all available row width while the label column shrinks to zero. The menu's viewport width cap does not cap that column, so the user can lose the item name and must horizontally scroll to reach the value.
- evidence: read
- severity: low
- size: design
- cause: unconstrained intrinsic value column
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
packages/ui/src/components/Menu/menuDom.ts
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx

<!-- done: 8 findings, files read: 17 -->
