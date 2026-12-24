## Focus restoration cannot see inside a closed shadow root
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:47 (useReturnFocus)
- scenario: Mount the host and a focusable context-menu target inside a closed shadow root. Open from the focused target and press Escape. The saved element is the shadow host, since document.activeElement is retargeted and focusedElementOf can only descend into open roots. When the panel is inside that root too, the focus-ownership check also sees the host instead of the panel. The target should regain focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: focus lookup starts outside the closed root
- confidence: sure

## A cross-document MenuButton portal can steal focus back from the opener document
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:54 (useMenuTrigger)
- scenario: Set MenuButton's portalContainer to a popout body, open the menu, then click a text input in the original window. The popout blur closes the menu and tests only focus in the popout, where its panel can still be active. Focus restoration can then land on the opener's button instead of respecting the control the user is moving to. The reverse document arrangement also leaves outside presses in the trigger's document unobserved by the menu's outside-press listener.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useDismiss.ts
- size: design
- cause: dismissal and return-focus state use only the panel window
- confidence: likely

## Removing every entry leaves an empty MenuButton menu open
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:40 (useMenuTrigger)
- scenario: Open a MenuButton backed by a static items array, then have an async update replace it with an empty array. The controller receives zero entries but the empty panel stays mounted and the button still reports aria-expanded. Opening with that same array directly is rejected by show.
- evidence: read
- severity: medium
- size: function
- cause: live entry replacement bypasses the empty-menu check
- confidence: sure

## Drag-to-select disarms before reaching rows in a closed shadow root
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:163 (Panels)
- scenario: Portal a MenuBar into a container in its closed shadow root. Press a title, drag to an enabled row, and release. Window capture sees the host as the first visible element of the composed path, so inMenu returns false and clears the armed pointer. The row receives pointerup with no arming and never chooses the item.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useDismiss.ts
- size: function
- cause: release capture treats a retargeted shadow host as an outside press
- confidence: sure

## A MenuButton placed in another document uses the opener's viewport coordinates
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:21 (usePanelPlacement)
- scenario: Pass MenuButton a portalContainer in the parent document from inside an iframe offset from the parent's origin. The trigger rectangle is iframe-relative but placement clamps and positions that rectangle in the parent's viewport. The panel appears near the iframe-relative coordinates on the parent page instead of beside the trigger's visible position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuUnder.ts
- size: design
- cause: placement combines client rectangles from different viewports
- confidence: sure

## The WebKit keyboard fallback watches the wrong window when the menu portals elsewhere
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: In a browser whose contextmenu event has neither pointerType nor mozInputSource, render the context-menu target in a React iframe portal and draw the host's panels in the parent document. Shift+F10 fires inside the iframe, while the hook watches the ambient parent window and the host also watches the parent window. The resulting menu is classified as pointer-opened and starts with no keyboard highlight.
- evidence: read
- severity: medium
- size: function
- cause: fallback watcher is bound to the ambient window instead of the trigger window
- confidence: sure

## Focusing a link row directly blocks menu navigation
- where: packages/ui/src/components/Menu/MenuPanel.tsx:143 (panelKey)
- scenario: Focus a menu's anchor row through the DOM, which is allowed with its tabIndex of -1, then press Down or Enter. The panel takes the descendant branch, drops Down, and only refocuses itself for Enter while leaving the anchor's native activation in play. A focused menuitem should still navigate or choose through the controller.
- evidence: read
- severity: low
- size: function
- cause: all descendant key targets are treated as editors
- confidence: sure

## Attached number units can be clipped at the panel boundary
- where: packages/ui/src/components/Menu/Menu.module.css:131 (.unitAttached)
- scenario: Show a number row with a percent suffix in a narrow viewport or inside a menu that needs a vertical scrollbar. The width cap and end alignment put the field at the end of its grid track, but the percent sign sits outside the field's measured width. When the sign extends beyond the panel's available padding, the panel's overflow clips it or requires horizontal scrolling to see the unit.
- evidence: read
- severity: low
- size: function
- cause: attached suffix width is excluded from sizing and alignment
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
