## Ordinary link activation navigates the opener instead of the popout
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:17 (linked)
- scenario: Open a menu containing a link in a portal in another document, then click the link normally or activate it with Enter. The click suppresses native navigation and the controller calls the ambient window's location.assign, navigating the opener. The link should navigate the window hosting its menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: navigation uses the ambient window
- confidence: sure

## A keyboard context menu in a WebKit popout opens without keyboard highlighting
- where: packages/ui/src/components/Menu/useContextMenu.ts:30 (watchMenuKeys)
- scenario: Use Shift+F10 on a useContextMenu target in a popout in a browser that supplies a plain mouse event. The key and contextmenu are dispatched in the popout's window, but the fallback observes the opener, so the menu can open without highlighting the first row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: function
- cause: keyboard provenance is shared across windows
- confidence: sure

## Submenus can detach from their rows when the trigger scrolls
- where: packages/ui/src/components/Menu/MenuPanel.tsx:184 (usePlacement)
- scenario: Open a MenuButton with a submenu, open the child, and scroll the page enough to move the button while keeping both panels fully visible. The native scroll listener measures the child anchor before React commits the new root position. The root moves in its layout effect, but its size and the child's placement dependencies stay the same. The child stays at the old row position until another measurement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: child measurement does not follow ancestor position changes
- confidence: sure

## Redrawing a submenu at a different index commits its active draft early
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:180 (Panels)
- scenario: While editing a text field inside a submenu, redraw the menu with an item inserted above the submenu opener. The controller preserves the open submenu by key, but React remounts it because the opener's index changed. The old field flushes its draft as if it were removed, and the replacement loses the in-progress edit and caret.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: panel identity follows row index instead of entry key
- confidence: sure

## Making a button current while its menu has focus leaves focus on the body
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:42 (useMenuTrigger)
- scenario: Open MenuButton with the keyboard, then set its current prop to true while the panel holds focus. The current button is held but remains focusable. The render clears open directly and removes the focused panel, bypassing the focus return used on normal close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held transition bypasses focus restoration
- confidence: sure

## Release activation of a modified link opens from the opener window
- where: packages/ui/src/components/Menu/MenuPanel.tsx:105 (MenuPanel)
- scenario: In a popout menu bar, press a title, drag to a link with a relative href and release with Ctrl or Meta. The special release path calls the opener's window.open, resolving the URL against the opener when the popout has a different base URL.
- evidence: read
- severity: low
- fix:
- size: line
- cause: modified-release navigation uses ambient window
- confidence: sure

## A color picker reopens on its own when its row becomes editable again
- where: packages/ui/src/components/Menu/MenuPanel.tsx:58 (MenuPanel)
- scenario: Open the picker on a highlighted color row, then redraw the same menu with that row disabled and later enabled. The disabled render hides the picker but keeps its key in picking, because the highlight still names that row. Re-enabling the row mounts the picker without user activation, and while disabled the row still carries stale picker state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: picker state survives loss of row editability
- confidence: sure

## A menu overflows a viewport narrower than 180 pixels
- where: packages/ui/src/components/Menu/Menu.module.css:8 (.panel)
- scenario: Open a short menu in a 160-pixel-wide embedded viewport or popout. The 180-pixel minimum wins over the viewport maximum. Placement can move the panel to the viewport edge but cannot make its right edge fit, clipping the row's trailing controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed minimum exceeds the viewport maximum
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

<!-- done: 8 findings, files read: 17 -->
