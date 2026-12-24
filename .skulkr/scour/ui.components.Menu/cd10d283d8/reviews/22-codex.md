## Pressing outside the menu in its trigger's document does not dismiss a cross-document portal
- where: packages/ui/src/components/Menu/useDismiss.ts:22 (useDismiss)
- scenario: Open a MenuButton with a portalContainer in a same-origin iframe, then wheel over content next to the trigger in the parent document. The parent wheel never reaches the iframe's listener, so the menu stays open instead of dismissing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: dismissal subscribes only to the panel window
- confidence: sure

## Escape fails to restore focus to a trigger in a closed shadow root
- where: packages/ui/src/components/Menu/menuDom.ts:25 (canReturnMenuFocus)
- scenario: Open a MenuButton inside a closed shadow root whose overlay container is in the same root, then press Escape. The document's active element is the shadow host, which cannot be resolved to the panel through shadowRoot. The ownership check fails and removing the panel drops focus instead of returning it to the button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx, packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: document-level focus lookup cannot enter closed roots
- confidence: sure

## The context menu saves the shadow host instead of the previously focused control
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:46 (useReturnFocus)
- scenario: With a focused text field inside the same closed shadow root as ContextMenuHost, open the context menu from the keyboard. The saved element is the shadow host. Even if focus falls to the body before menu close and restoration is allowed, attempting to focus the host cannot restore the original field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus capture starts at the document instead of the host marker's root
- confidence: sure

## Menu bar drag-release over a row inside a closed shadow root is discarded
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:163 (Panels)
- scenario: Press a MenuBar title, drag onto a row and release in a menu drawn in the same closed shadow root. The window capture listener sees the shadow host and clears the armed pointer before the row's pointerup handler can use it. The command should run on release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useDismiss.ts
- size: function
- cause: early disarm treats the retargeted event as outside
- confidence: sure

## Switching menu bar titles can rearm a pointer that has already been released
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:87 (OpenPanels)
- scenario: Press a MenuBar title and release over that title. Move the same mouse onto a neighboring title, then press and drag from one row to another in its menu. The neighboring title inherited the original pointer ID from MenuBar's opened.release even though the old panels disarmed it. The drag release now invokes the destination row without a click or a drag begun on the title.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuBar/MenuBar.tsx
- size: design
- cause: disarming clears a panel-local ref while the title retains the armed pointer
- confidence: sure

## A cross-root menu can lose the name of its icon-only trigger
- where: packages/ui/src/components/Menu/MenuPanel.tsx:70 (MenuPanel)
- scenario: A trigger named by aria-labelledby opens a panel portaled outside its shadow root. The panel cannot use a cross-root ID reference, but its fallback reads only the trigger's own aria-label and text. An icon-only trigger with neither leaves the menu unnamed even though the trigger has a name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cross-root naming fallback omits the trigger's label reference
- confidence: sure

## Cross-document menu placement uses coordinates from the trigger window
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:22 (usePanelPlacement)
- scenario: A MenuButton beside an offset same-origin iframe portals its menu into the iframe. The trigger rectangle comes from the parent viewport, but the menu treats it as an iframe viewport rectangle and clamps against the iframe. Even when the trigger edge lines up with visible space in the iframe, the menu can open far from that edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport coordinates are mixed across documents
- confidence: sure

## Keyboard context menu detection can miss the WebKit fallback in another window
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: A React tree in one window portals a context-menu target into another window while its ContextMenuHost stays in the first. For a WebKit Shift+F10 contextmenu event with no native device information, both watchers are attached to the first window. The target opens a pointer menu with no initial highlight instead of a keyboard menu.
- evidence: read
- severity: low
- fix:
- size: design
- cause: watcher follows the hook's ambient window instead of the target window
- confidence: sure

## A malformed link throws during menu activation
- where: packages/ui/src/components/Menu/menuDom.ts:32 (navigateMenuLink)
- scenario: A caller builds link entries from editable URLs and a user leaves an incomplete address such as https://. Choosing the item with Enter or a plain click throws from new URL. The ordinary anchor path can handle the invalid address without an uncaught JavaScript exception.
- evidence: read
- severity: low
- fix:
- size: function
- cause: URL parsing assumes every href is valid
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
packages/ui/src/components/Menu/usePanelPlacement.ts

<!-- done: 9 findings, files read: 18 -->
