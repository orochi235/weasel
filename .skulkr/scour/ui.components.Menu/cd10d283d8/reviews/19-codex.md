## An open button menu becomes an empty popup when its entries disappear
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:40 (useMenuTrigger)
- scenario: A MenuButton starts with a static list of selection commands. The selection changes while the menu is open and the caller supplies an empty list. The update keeps the menu open and replaces its contents with zero rows, even though opening with the same list is refused. The popup should close when its last entry disappears.
- evidence: read
- severity: medium
- size: function
- cause: live updates bypass the empty-list gate
- confidence: sure

## Closing a menu inside a closed shadow root can strand focus
- where: packages/ui/src/components/Menu/menuDom.ts:26 (canReturnMenuFocus)
- scenario: Render a MenuButton and its menu in a closed shadow root, open it and press Escape. The document reports the shadow host as active and focusedElementOf cannot descend through its closed shadowRoot property. The ownership test fails before the panel is removed, so the button does not regain focus.
- evidence: read
- severity: medium
- size: function
- cause: ownership is checked against document-retargeted focus
- confidence: sure

## A menubar drag release cannot activate a row inside a closed shadow root
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:163 (Panels)
- scenario: Mount the menubar and its portal host inside a closed shadow root, press a title, drag onto an enabled command and release. Window capture sees the shadow host instead of the row, treats the release as outside, and clears the armed pointer before the row receives it. The command should run on that release.
- evidence: read
- severity: medium
- size: function
- cause: window capture disarms from the retargeted event
- confidence: sure

## A trigger in a separate window supplies the wrong coordinates for an explicitly portaled menu
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:20 (usePanelPlacement)
- scenario: Set a MenuButton's portalContainer to an element in a same-origin iframe whose origin is offset from the button's window. Placement reads the trigger's bounding rectangle in the parent window and uses its coordinates directly in the iframe viewport. The menu appears offset from the button even where both viewports overlap and there is enough space.
- evidence: read
- severity: medium
- size: function
- cause: anchor coordinates and placement bounds use different viewports
- confidence: sure

## The closed-shadow dismissal fallback drops a real outside press if the menu rerenders first
- where: packages/ui/src/components/Menu/useDismiss.ts:33 (useDismiss)
- scenario: Put the menu portal inside a closed custom element and press exposed chrome on the shadow host itself. The fallback waits for a timer because the window cannot distinguish a host press from an internal press. If that press also updates the parent and changes the menu's close or inside callback, the effect cleanup makes the queued fallback inert. The click on the host should dismiss the existing menu.
- evidence: read
- severity: low
- size: function
- cause: deferred classification is tied to a callback subscription lifetime
- confidence: likely

## Two simultaneous menus in different windows can leave a context-menu trigger without keyboard detection
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: Keep ContextMenuHost in the main window and render a useContextMenu target into a same-origin popout through a React portal. In the browser fallback that reports a plain MouseEvent, both watchers are installed in the main window. Shift+F10 in the popout opens with pointer semantics and leaves the first row unhighlighted.
- evidence: read
- severity: low
- size: function
- cause: the trigger's keyboard watcher subscribes to the ambient window
- confidence: sure

## A pointer release with Shift held opens the wrong browsing context
- where: packages/ui/src/components/Menu/MenuPanel.tsx:120 (MenuPanel)
- scenario: Use a menu link in a menubar, holding Shift while dragging from the title and releasing on the link. A direct Shift-click is passed to the browser for its native new-window behavior, while the armed release combines Shift with Ctrl and Meta and always calls the new-tab path. The same link modifier has different effects for the two ways of choosing it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/Menu/menuDom.ts
- size: design
- cause: distinct link modifiers collapse to a single boolean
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
<!-- done: 7 findings, files read: 18 -->
