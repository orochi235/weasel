## Keyboard context menus in another window can be classified as pointer menus
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: Render a context-menu target in a popout with the provider and host in the opener. In a browser whose contextmenu event carries neither source property, Shift+F10 in the popout has no watcher there. The handler opens with pointer semantics and leaves the first row unhighlighted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: watcher uses ambient window
- confidence: sure

## Focus inside a closed shadow root is lost when a context menu closes
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:46 (useReturnFocus)
- scenario: Mount the host and a focusable context-menu target inside a closed shadow root. Open from the focused target and dismiss with Escape. The saved target is the shadow host because document.activeElement is retargeted and focusedElementOf cannot descend into a closed root. The ownership check also sees that host in place of the focused menu, so the original target does not regain focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: focus sampled outside the known shadow root
- confidence: sure

## Button menus in closed shadow roots skip returning focus
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:54 (close)
- scenario: Open a BarMenu whose button and panel share a closed shadow root, then press Escape from its focused panel. canReturnMenuFocus reads the shadow host at document scope, which the panel does not own. The panel goes away without returning focus to the button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: focus ownership checked outside the closed root
- confidence: sure

## Release-to-select is disarmed before the row sees it inside a closed shadow root
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:163 (Panels)
- scenario: Open a menu bar panel on pointer down in a closed shadow root and release over a row. The window capture listener sees the shadow host as the pressed element, treats it as outside, and clears the armed pointer before the row can select. The same press-and-release selects in an open root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture disarm uses a retargeted event path
- confidence: sure

## Cross-root panels lose the accessible name of buttons labelled by another element
- where: packages/ui/src/components/Menu/MenuPanel.tsx:71 (MenuPanel)
- scenario: Use the button trigger with an icon-only button named by aria-labelledby pointing to visible text in the button's shadow root, and portal its menu to document.body. The button has a name, but the fallback removes the panel's aria-labelledby and checks only aria-label and the button's own text. The panel should retain the trigger's name across the portal boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-root name fallback ignores label references
- confidence: sure

## A button menu can stay expanded after its live entries become empty
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:40 (useMenuTrigger)
- scenario: Pass a filtered entries list as the hook's live entries argument. Open with one result and let an external update remove the last result. The hook reports open and leaves an empty focusable panel on screen, although show refuses the same empty list. The menu should close and restore focus when the live list becomes empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live entry replacement bypasses the empty-menu guard
- confidence: sure

## Shift activation of a menu link changes meaning on press-and-release
- where: packages/ui/src/components/Menu/MenuPanel.tsx:119 (MenuPanel)
- scenario: In a browser configured to open Shift-clicked links in a new window, Shift-clicking an already-open link row uses the browser's new-window action. Holding the menu-bar title down and Shift-releasing on the same link instead routes through window.open with _blank, which can open a tab. The release path should preserve the same disposition the click path honors.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/Menu/menuDom.ts
- size: design
- cause: distinct link modifiers collapse to one new-tab flag
- confidence: likely

## A context menu portaled into a popout leaves focus behind when dismissed
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:52 (giveBack)
- scenario: Mount the context-menu host beside its trigger in the opener and assign the portal to a same-origin popout. Opening transfers focus into the popout menu. On Escape, restoration checks the opener document's active element, which may still be the original trigger according to that document even though the popout owns actual focus. The popout menu disappears while focus stays in the popout instead of returning to the original trigger.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: return-focus guard samples the wrong document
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
packages/ui/src/components/Menu/usePanelPlacement.ts

<!-- done: 8 findings, files read: 18 -->
