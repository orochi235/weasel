## Activating a portaled link navigates the owner window instead of the menu window
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:17 (linked)
- scenario: Portal a menu into a same-origin popout, then activate an href row by Enter or ordinary click → the main window navigates, while modified native clicks resolve against the popout document. Ordinary activation should navigate in the menu's window and resolve relative URLs there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambient window captured by link invoker
- confidence: sure

## Keyboard context menus in a popout lose their keyboard source on WebKit
- where: packages/ui/src/components/Menu/useContextMenu.ts:30 (watchMenuKeys)
- scenario: Render a React context-menu target into a same-origin popout and press Shift+F10 where contextmenu is a plain MouseEvent → the listeners on the main window never see the popout's keydown or contextmenu, so the new panel lacks the initial keyboard highlight.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: keyboard fallback state tied to ambient window
- confidence: sure

## Removing the focused value row during a redraw drops keyboard focus
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:145 (Panels)
- scenario: Edit a text row in the root context menu and refresh its entries so that row disappears while other rows remain → the pre-commit focus check sees the old input inside a surviving panel and suppresses panel focus. Removing the input leaves focus on the body, so arrow keys no longer reach the open menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: focus survival inferred from panel depth alone
- confidence: sure

## Submenus stay at stale positions when panels scroll inside a shadow root
- where: packages/ui/src/components/Menu/MenuPanel.tsx:184 (usePlacement)
- scenario: Host a tall menu in an open shadow root, open a submenu, then scroll the parent panel using its scrollbar → the element's non-composed scroll event never reaches the window listener. The submenu stays in place even when its row scrolls fully out of sight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation outside the menu's shadow root
- confidence: sure

## A button menu fails to follow scrolling within a shadow root
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:74 (useMenuTrigger)
- scenario: Open a menu from a button inside a scrollable container in a shadow root, then scroll the container programmatically → the button moves while the menu keeps the old anchor rectangle because the non-composed scroll event never reaches the window.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: trigger scroll listener only attached to window
- confidence: sure

## A color picker can reopen when its row becomes editable again
- where: packages/ui/src/components/Menu/MenuPanel.tsx:58 (MenuPanel)
- scenario: Open the picker on Fill, then redraw the same color row as disabled while it remains highlighted, and later enable it again → the picker unmounts while disabled but its key remains in picking, so enabling it opens the dialog without an activation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: picker state survives loss of editability
- confidence: sure

## Modified drag-release resolves relative links in the wrong document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:105 (MenuPanel)
- scenario: Render a menu bar and its panels in a same-origin popout whose base URL differs from the main document. Hold the title, drag to a relative href row and release with Ctrl or Meta → the new tab resolves the href using the main document, unlike a native modified click on the same row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ambient window used by modified release
- confidence: sure

## A wide menu leaves its rightmost controls outside a magnified viewport
- where: packages/ui/src/components/Menu/MenuPanel.tsx:163 (usePlacement)
- scenario: Open a menu with a long label or value in a magnified containing block where the panel's measured width after scaling exceeds the viewport → placement moves it to the viewport edge but its width still exceeds the viewport. The CSS viewport cap is applied before scaling, so value controls at the inline end can be unreachable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css
- size: function
- cause: placement accounts for scale while size constraints do not
- confidence: sure

## Closing a button menu can steal focus from an outside control
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:54 (close)
- scenario: Open a MenuButton normally, move focus programmatically to a search field in the same window, then wheel over that field → outside-wheel dismissal focuses the menu button, interrupting editing in the search field. The button should receive return focus when the menu still owns focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional focus restoration on ordinary opens
- confidence: sure

## Top-level context menus have no accessible name
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:30 (ContextMenuHost)
- scenario: Open the Edit context menu in the story and inspect its accessibility tree → the focused root menu has no accessible name. Button menus pass a label reference and submenus name their parent row, but context menus never pass a label to the root panel.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/routing/src/menus/menuHost.ts
- size: design
- cause: context menu identity does not reach the root panel's accessible label
- confidence: sure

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

<!-- done: 10 findings, files read: 17 -->
