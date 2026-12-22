## Keyboard activation navigates the opener instead of the popout
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:17 (linked)
- scenario: Render a menu with a relative href in a same-origin popout using the opener's React tree and activate the link with Enter. The ambient window navigates even though the link belongs to the popout, whose location and base URL should govern navigation.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: navigation closes over the ambient window
- confidence: sure

## Modified drag-release opens links relative to the opener
- where: packages/ui/src/components/Menu/MenuPanel.tsx:105 (MenuPanel)
- scenario: Open an armed menu in a popout at a different URL path and release over a relative link with Ctrl or Meta held. The opener's window.open resolves that link from the opener's page, while a modified click on the same anchor resolves it from the popout.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: ambient window used for modified release
- confidence: sure

## WebKit's keyboard context-menu tracking misses popout events
- where: packages/ui/src/components/Menu/useContextMenu.ts:30 (watchMenuKeys)
- scenario: Render a context-menu target through an opener-owned React portal into a popout and press Shift+F10 in WebKit. The fallback key tracker listens on the opener, so a plain contextmenu event in the popout opens as pointer input and fails to highlight the first row.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: key tracking uses the ambient window
- confidence: sure

## A submenu lags behind its button-anchored parent during scrolling
- where: packages/ui/src/components/Menu/MenuPanel.tsx:155 (usePlacement)
- scenario: Open a MenuButton in a scrollable container, open a submenu and scroll the container one notch while both panels fit. The submenu's window scroll listener measures its row before React commits the button's remeasured anchor. The parent panel moves on commit, but the submenu has no changed anchor dependency and the position-only move does not trigger ResizeObserver, so it stays at the old row coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: submenu placement watches dimensions and scroll events but misses committed parent movement
- confidence: sure

## An explicit portal across a shadow boundary loses the menu's accessible name
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:93 (useMenuTrigger)
- scenario: Put a MenuButton in an open shadow root and pass a light-DOM element as its documented portalContainer. The panel's aria-labelledby names the trigger's ID from another tree scope, where the browser cannot resolve it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: design
- cause: the trigger ID is the only supplied label
- confidence: sure

## Closing a submenu can strand focus when its color picker is active
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:145 (Panels)
- scenario: Open an alpha-enabled color picker in a submenu and focus its opacity slider. Scroll the parent panel until the submenu's owning row is out of view. The submenu collapses and unmounts its picker, but staysInMenu counts every picker as surviving the render. The surviving panel therefore receives focus=false and the menu loses keyboard focus when the slider disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx, packages/ui/src/components/Menu/menuParts.ts
- size: function
- cause: registered parts lack panel lifetime information
- confidence: sure

## An unrelated pointer consumes the menu bar drag's armed release
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:154 (Panels)
- scenario: Press and hold a menu bar title with the mouse, then release an independent secondary pointer, such as a pen, while the primary mouse button remains held. The unrelated pointerup disarms the menu, so dragging onto a command and releasing the mouse no longer chooses it. Conversely, another primary-button pointer released on a row can choose it while the original is still down.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/MenuBar/MenuBar.tsx, packages/ui/src/components/MenuBar/MenuBarTitle.tsx
- size: design
- cause: release arming has no pointer identity
- confidence: sure

## A text edit's Enter key can submit the surrounding form
- where: packages/ui/src/components/Menu/MenuPanel.tsx:131 (panelKey)
- scenario: Place a MenuButton within a form and set its portalContainer to a div inside that form. Edit a text row and press Enter. The field commits and the panel takes focus, but neither MenuTextValue nor panelKey cancels the key's default, so the text input can implicitly submit the form.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: line
- cause: an edit-ending Enter stops propagation only
- confidence: likely

## The context-menu story has no focusable keyboard target
- where: packages/ui/src/components/Menu/ContextMenuHost.stories.tsx:71 (Target)
- scenario: Tab through the RightClick story and try Shift+F10 to open Edit. The contextmenu handler is on an unfocusable div with no focusable descendants, so the keyboard event cannot reach the example's target.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: the context-menu target is pointer-only
- confidence: sure

## A throwing draft setter skips controller disposal during unmount
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:105 (OpenPanels)
- scenario: Type into a text row whose setter rejects the value by throwing, as the menu controller's setter tests allow, then remove the host programmatically with the draft still pending. Cleanup invokes the setter through drafts.emit before c.dispose. The exception bypasses disposal, leaving a pending submenu hover timer live if one was armed.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: disposal is sequenced after fallible draft callbacks without finally
- confidence: sure

## Pressing a row inside a closed shadow root is treated as an outside press
- where: packages/ui/src/components/Menu/useDismiss.ts:19 (useDismiss)
- scenario: Mount a MenuButton and its configured portal container inside a custom element's closed shadow root. Open the menu and press a command. The window capture listener sees the shadow host at the start of the exposed composed path, so it dismisses the menu before the row can receive its click.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: design
- cause: window-level classification cannot see closed-root event targets
- confidence: sure

## The menu overflows viewports narrower than 180 CSS pixels
- where: packages/ui/src/components/Menu/Menu.module.css:9 (.panel)
- scenario: Open a menu in a narrow iframe or a highly zoomed browser whose viewport is 160 CSS pixels wide. The 180px minimum wins over max-width: 100dvw, so placement cannot fit the panel and the far edge, including the ends of value controls, can be clipped.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/menuPanel.ts
- size: line
- cause: a fixed minimum width overrides the viewport maximum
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

<!-- done: 12 findings, files read: 17 -->
