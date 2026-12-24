## Modified drag-release bypasses the menu entry's normal activation
- where: packages/ui/src/components/Menu/MenuPanel.tsx:119 (MenuPanel)
- scenario: Press a menu bar title, drag onto a link, and release with Shift held → the menu forces a new tab even where clicking the same link with Shift would request a new window through the browser.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/Menu/menuDom.ts
- size: design
- cause: distinct browser gestures collapsed into a new-tab flag
- confidence: sure

## A replaced row can stay scrolled out of view at the highlighted index
- where: packages/ui/src/components/Menu/MenuPanel.tsx:63 (MenuPanel)
- scenario: A live menu redraw replaces separators above the highlighted row with taller command rows while retaining the highlighted key and index → the highlight can move below the scroller's visible edge while the reveal effect never reruns.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: reveal effect only tracks the numeric highlight and IDs
- confidence: sure

## An open MenuButton can become an empty focused menu
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:40 (useMenuTrigger)
- scenario: Open a MenuButton showing the current selection's available commands, then update its entries to an empty array when the selection goes away → the existing menu remains open with no rows and the trigger still reports expanded. Opening that same empty array from the closed state is expressly refused.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: live entry updates bypass the opening guard
- confidence: sure

## Closing a menu inside a closed shadow root loses focus restoration
- where: packages/ui/src/components/Menu/menuDom.ts:25 (canReturnMenuFocus), packages/ui/src/components/Menu/ContextMenuHost.tsx:46 (useReturnFocus)
- scenario: Mount a menu and its invoking button inside a closed shadow root, open it with the keyboard and press Escape → document.activeElement is the shadow host. The focus helper cannot descend through its null shadowRoot, so the menu is judged to lack focus and focus does not return to the opener. The context host also records the host instead of the original focused element when opening.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: focus is read from the document instead of the accessible local root
- confidence: sure

## Closed shadow roots disarm menu-bar drag selection before the row sees the release
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:163 (Panels)
- scenario: Mount a menu bar and its portal container inside a closed shadow root, press a title, drag onto a menu row, and release → the window capture listener sees the retargeted shadow host and clears the armed pointer. The row then receives pointerup with no arming and never activates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuDom.ts
- size: function
- cause: outside-release detection runs on a composed path that hides the row
- confidence: sure

## Cross-document menu portals place panels using coordinates from the wrong viewport
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:22 (usePanelPlacement)
- scenario: Mount a MenuButton in the parent page and set its portalContainer to an element in a same-origin iframe positioned away from the page origin → the menu applies the button's parent-viewport rectangle to the iframe's viewport and appears offset or clamped to an unrelated edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuUnder.ts
- size: design
- cause: trigger and panel viewport coordinates are treated as interchangeable
- confidence: sure

## A disabled-on-update MenuButton loses its focus destination when the menu closes
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:55 (useMenuTrigger)
- scenario: While keyboard focus is inside a MenuButton menu, change the button's disabled prop to true → the button is already natively disabled when the held layout effect tries focusing it. The attempt fails, and removing the focused panel drops focus to the body.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: focus restoration assumes the trigger is still focusable
- confidence: sure

## A closed-root trigger is treated as an outside press when the menu portals out
- where: packages/ui/src/components/Menu/useDismiss.ts:22 (useDismiss)
- scenario: Put a MenuButton inside a closed shadow root and set portalContainer to the document body. With its menu open, press the trigger → the outside listener sees only the shadow host and runs dismissal before the button's own toggle handler. The dismiss path can close the menu without setting the trigger's click suppression, allowing the following click to reopen it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: only the panel's closed roots are observed for inside presses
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
