## Controller-activated links navigate the opener instead of the popout
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:17 (linked)
- scenario: Render a menu in a same-origin popout from the opener's React tree and press Enter on a link row. The controller invokes the module window's location.assign, navigating the opener and resolving relative links there. The link should navigate the menu's document, as a browser-handled link does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambient window in the link callback
- confidence: sure

## Focus restoration can take focus away from a different menu
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:47 (useReturnFocus)
- scenario: Open a context menu from a canvas, move focus to a separate menu, then close the context menu programmatically. The generic role selector accepts the second menu as the first menu's focus and sends it back to the canvas. Focus should stay in the second menu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus ownership inferred from a document-wide selector
- confidence: sure

## WebKit keyboard context menus in a popout open in pointer mode
- where: packages/ui/src/components/Menu/useContextMenu.ts:30 (watchMenuKeys)
- scenario: Render the documented useContextMenu target into a same-origin popout from an opener-owned React tree. Shift+F10 in WebKit sends keydown and a plain contextmenu event to the popout window. The observer watches the opener, so the menu lacks the keyboard opening highlight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard-source fallback uses one ambient window and shared flags
- confidence: sure

## Submenus in a shadow root do not follow their scrolling parent panel
- where: packages/ui/src/components/Menu/MenuPanel.tsx:184 (usePlacement)
- scenario: Open a submenu from a long menu inside a shadow root and scroll the parent until the anchor row moves or disappears. The element scroll event stays in the shadow root, so the window capture listener never places or collapses the submenu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-composed scroll observed only on window
- confidence: sure

## A menu button inside a shadow root leaves its menu behind when its strip scrolls
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:74 (useMenuTrigger)
- scenario: Put a MenuButton in a horizontal strip inside a shadow root, open it, then scroll the strip. The trigger moves but the stored anchor does not update because the scroll never reaches the window listener.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: scroll listener lives outside the event's root
- confidence: sure

## Closing a submenu with focus in its color picker leaves the remaining menu without focus
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:155 (Panels)
- scenario: Open a submenu, focus the hex field in its color picker, then scroll the parent panel until the submenu's anchor leaves view. Placement collapses the submenu. The focus calculation counts every registered picker as surviving, so the surviving parent panel declines focus and the focused picker unmounts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuParts.ts, packages/ui/src/components/Menu/MenuColorValue.tsx
- size: function
- cause: registered parts have no surviving-panel check
- confidence: sure

## Modified link release opens from the wrong browsing context in a popout
- where: packages/ui/src/components/Menu/MenuPanel.tsx:105 (MenuPanel)
- scenario: In a menu bar rendered in a popout, hold the pointer from the title to a relative link row and release with Ctrl or Meta. The new tab resolves the href against the opener via its window.open. The equivalent modified click on the actual anchor resolves against the popout document.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: line
- cause: ambient window used for modified release navigation
- confidence: sure

## An open button menu keeps stale anchor geometry after a layout change
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:74 (useMenuTrigger)
- scenario: Open a MenuButton in a toolbar, then let an adjacent asynchronous control appear and shift the button without scrolling or resizing the window. The menu stays at the opening coordinates. Even a panel resize only reuses those coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor rectangle refreshed only on scroll
- confidence: sure

## A portaled menu can reverse the trigger's reading direction
- where: packages/ui/src/components/Menu/MenuPanel.tsx:171 (usePlacement)
- scenario: Put an RTL MenuButton in a localized section of an LTR page and portal its menu to the page body. The panel inherits LTR from the destination, so alignment, submenu opening direction and Left/Right behavior follow the page instead of the trigger.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: design
- cause: direction inferred only after portaling
- confidence: sure

## Long shortcut labels can push the menu contents past the viewport
- where: packages/ui/src/components/Menu/Menu.module.css:21 (.row)
- scenario: Supply an item with a long plain-text shortcut label and open the menu on a narrow viewport. The auto trailing track has no shrinkable minimum, so the row can overflow the capped panel and need horizontal scrolling to reveal the shortcut. The label's ellipsis cannot bound the trailing track.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded intrinsic width of the trailing grid track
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
