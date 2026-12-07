## Selecting an action can discard an uncommitted field edit
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:81 (OpenPanels)
- scenario: Type a new value into a focused menu field, then activate a different action row via an assistive-technology click that does not move DOM focus. The controller marks itself closed before calling the host's close callback, so both the resulting blur and the teardown flush drop the edit.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: design
- cause: controller rejects writes before pending drafts are flushed
- confidence: likely

## Space activates a value row midway through a typeahead search
- where: packages/ui/src/components/Menu/MenuPanel.tsx:71 (MenuPanel)
- scenario: Type “font” to highlight an editable Font family row, then type a space while searching for “Font size”. The panel focuses the Font family input and subsequent characters edit it. The controller's typeahead explicitly accepts a space that can extend an ongoing search.
- evidence: read
- severity: medium
- fix: packages/menu/src/keyPlan.ts, packages/menu/src/controller.ts
- size: design
- cause: panel bypasses the controller's typeahead and activation ordering
- confidence: sure

## Right-clicking an open menu button closes its menu
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:67 (useMenuTrigger)
- scenario: Open a MenuButton and right-click the same button. Its pointerdown closes the custom menu and focuses the trigger even though the secondary button is for the browser context menu. A middle-button press also toggles it closed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointerdown handler accepts every button
- confidence: sure

## Removing a submenu while editing its text loses the draft
- where: packages/ui/src/components/Menu/menuParts.ts:28 (useMenuDraft)
- scenario: Edit a text field in one submenu, then hover another submenu in its parent until it opens without clicking. React removes the original field without a React blur event. Its cleanup only unsubscribes, so the draft is lost and closing the remaining menu cannot commit it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: function
- cause: drafts flush on controller teardown but not on row teardown
- confidence: sure

## Removing a submenu can strand keyboard focus on the page
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:118 (Panels)
- scenario: Focus a submenu's number or text field, then hover the parent panel's other rows until the submenu closes or changes. The render sees focus inside the old field and suppresses focus transfer. The field is then removed, leaving focus on the body while the menu remains visible, so Escape and arrows no longer reach it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus ownership is tested before the focused panel is removed
- confidence: sure

## Removing a number field can save a value the user erased
- where: packages/ui/src/components/Menu/MenuValue.tsx:25 (MenuNumberValue)
- scenario: With Magnification at 8, type 12, then clear the field and let the application replace the open menu while the input still has focus. UnitField reports valid numeric input only, so the teardown flush writes the stale 12. Normal blur on the empty input would retain 8.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: last valid preview is used as the final draft
- confidence: sure

## Nested context menu handlers replace the child's menu with the parent's
- where: packages/ui/src/components/Menu/useContextMenu.ts:16 (useContextMenu)
- scenario: Attach useContextMenu to a list and to one of its rows with different menu IDs. Right-click the row. Its handler opens the row menu and prevents the default, but the ancestor handler still runs and replaces it with the list menu. An ancestor whose menu resolves empty closes the row menu instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bubbled contextmenu is handled again after being claimed
- confidence: sure

## Tab can move focus outside an open menu without dismissing it
- where: packages/ui/src/components/Menu/MenuPanel.tsx:64 (onKeyDown)
- scenario: Focus the last text field in a menu, then Tab to a focusable page element after the portal. The descendant branch bypasses the controller's Tab dismissal, so the menu stays open and subsequent keys go to the page. Tab on the panel itself takes the opposite path, swallowing the browser's focus advance and returning focus to the opener.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: Tab handling depends on whether focus is on the panel or a child
- confidence: sure

## Submenu carets point the wrong way in right-to-left menus
- where: packages/ui/src/components/Menu/Menu.module.css:76 (submenu caret)
- scenario: Open an Arabic menu under an RTL theme with room on both sides. Submenus open to the left and ArrowLeft opens them, but the submenu caret still points right.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed LTR caret rotation
- confidence: sure

## A menu opened before the focus subscriber mounts cannot restore focus
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:36 (useReturnFocus)
- scenario: Open a host menu from a child mount effect while a trigger has focus and the ContextMenuHost is mounting in the same commit. The host sees an already-open menu when it subscribes, the panel takes focus, and closing the menu leaves focus on the body instead of restoring the trigger.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial open state is recorded without capturing the previous focus
- confidence: likely

## A stopped pointerup leaves drag-to-choose armed
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:68 (OpenPanels)
- scenario: Start a drag-to-choose menu-bar interaction and release over an outside widget that stops pointerup propagation. The window's bubble listener misses the release. A later pointerup over a row still invokes it in addition to the click pathway if the row stays mounted.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: one-shot release disarm depends on event bubbling to window
- confidence: sure

## Moving onto a separator leaves a submenu's hover timer running
- where: packages/ui/src/components/Menu/MenuRow.tsx:50 (MenuRow)
- scenario: Move across “Arrange” and stop on the separator immediately below it before the 200 ms hover delay. The separator sends no hover update and the pointer has not left the panel, so “Arrange” opens while the pointer rests on the separator. Panel padding has the same problem.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: in-panel space outside interactive rows never clears hover
- confidence: sure

## A submenu remains interactive after its parent row scrolls out of view
- where: packages/ui/src/components/Menu/MenuPanel.tsx:148 (usePlacement)
- scenario: Hover a submenu in a tall, scrollable root menu, then wheel-scroll the root until that row is fully clipped. Its bounding rect still exists, so the child panel is pinned to a viewport edge and remains interactive next to unrelated visible rows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: submenu placement follows the row rect without checking its visibility
- confidence: sure

## Menus portaled into a shadow tree dismiss on their own pointer events
- where: packages/ui/src/components/Menu/useDismiss.ts:12 (useDismiss)
- scenario: Give a MenuButton a portalContainer inside an open shadow root, open it, and press or wheel over one of its menu rows. The event reaches the window with the shadow host as its target. The host is outside the panel according to contains(), so the window listener closes the menu during its own interaction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: outside detection checks the retargeted event target
- confidence: sure

## Menu fields and submenu anchors cannot be looked up inside a shadow tree
- where: packages/ui/src/components/Menu/MenuPanel.tsx:37 (activate)
- scenario: Open a MenuButton whose portalContainer is inside an open shadow root. Highlight a text row and press Enter. The panel consumes the key but document.getElementById cannot find the field. Opening a submenu by keyboard likewise misses the parent row lookup and places the child from the viewport origin instead.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: document-wide ID lookup does not cross the shadow boundary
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
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx

<!-- done: 15 findings, files read: 16 -->
