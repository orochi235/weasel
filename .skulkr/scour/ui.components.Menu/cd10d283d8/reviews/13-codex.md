## A wide row can push menu fields outside a narrow viewport
- where: packages/ui/src/components/Menu/Menu.module.css:4 (.panel)
- scenario: Open a menu on a phone with a long translated label followed by a numeric field. The nonwrapping label and grid can make the panel wider than the viewport, and placement can only shift its left edge to zero. The field can sit beyond the visible window with no visible scrollbar on a touch device. The menu should constrain its width and provide access to the entire row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconstrained panel width
- confidence: sure

## A highlighted value row steals Space from active typeahead
- where: packages/ui/src/components/Menu/MenuPanel.tsx:71 (MenuPanel)
- scenario: With menu focus on the panel, type a prefix such as "file" that highlights a text row labelled "File name". Immediately press Space to continue searching for "file name". The panel sends focus to the field before the controller can extend the matching search, unlike the controller's documented handling of Space during typeahead.
- evidence: read
- severity: medium
- fix: packages/menu/src/keyPlan.ts, packages/menu/src/keys.ts, packages/menu/src/controller.ts
- size: design
- cause: value activation bypasses key planning
- confidence: sure

## Hovering away from a submenu can discard an in-progress text edit
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:132 (Panels)
- scenario: Open a submenu, edit its text field, then move the pointer over another parent row until the submenu disappears, without clicking or pressing a key. The focused field is removed with its uncommitted value. React does not deliver blur for the removed field, and the draft emitter runs only when the entire menu goes away, by which time the field has unsubscribed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuParts.ts, packages/ui/src/components/Menu/MenuValue.tsx
- size: design
- cause: draft flushing has menu lifetime while fields have panel lifetime
- confidence: sure

## Right-clicking a menu text field suppresses the browser's editing commands
- where: packages/ui/src/components/Menu/MenuPanel.tsx:90 (MenuPanel)
- scenario: Select part of a menu text field or right-click the numeric field to paste. The panel prevents the native context menu because the input is a DOM descendant. Text fields should retain the native Cut, Copy and Paste commands, as the portaled color picker already does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: suppression tests containment alone
- confidence: sure

## A submenu caret points the wrong way in RTL menus
- where: packages/ui/src/components/Menu/Menu.module.css:76 (.caret)
- scenario: Open a menu under an RTL theme with room to its left. The submenu opens to the left and ArrowLeft enters it, but the row's caret points right.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed rotation ignores inline direction
- confidence: sure

## A menu trigger closes on secondary-button presses
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:67 (useMenuTrigger)
- scenario: Open a MenuButton, then right-click its trigger. The outside-dismiss check treats the trigger as inside, but the trigger's own pointerdown closes the menu and returns focus. A secondary press should be available for the context menu, as only primary activation toggles the button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unfiltered pointer button
- confidence: sure

## A child context menu can be immediately replaced by its parent's menu
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: Put a context menu on an item inside a panel that also uses the hook. Right-click the item. The inner handler opens successfully and prevents the browser menu, but the event bubbles and the outer handler unconditionally opens its menu at the same point. The inner handler that claimed the event should win.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ignores defaultPrevented
- confidence: sure

## Removing a number field can commit a value the user already erased
- where: packages/ui/src/components/Menu/MenuValue.tsx:34 (MenuNumberValue)
- scenario: Change 5 to 12, erase the field, and have the app programmatically remove the open menu while the field still has focus. UnitField does not send an onInput preview for blank or unparseable text. The menu teardown flushes the previous preview, writing 12 even though ordinary blur on the empty field would keep 5.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: teardown tracks the last valid preview instead of the current draft
- confidence: sure

## Moving onto a separator can still open the submenu the pointer left
- where: packages/ui/src/components/Menu/MenuPanel.tsx:89 (MenuPanel)
- scenario: Hover an unopened submenu row, then move over the separator or panel padding before its opening timer fires. Neither target reports a null hover, and the pointer never leaves the panel. The controller opens the submenu under a stale highlight. Blank space should cancel the pending hover as it does when the pointer leaves the panel.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: function
- cause: no within-panel hover handler for nonrows
- confidence: sure

## Tabbing out of an editing field can leave the menu open
- where: packages/ui/src/components/Menu/MenuPanel.tsx:64 (MenuPanel)
- scenario: Focus the last text or numeric field in a menu and press Tab when the next tabbable element is outside it. The field blurs and commits, and focus moves outside while the menu remains visible. When the panel itself owns focus, the same key goes to the controller and closes the menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: field key handling bypasses Tab dismissal and no focus-exit handler closes the menu
- confidence: sure

## Removing a context menu host leaves focus on the body
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:37 (useReturnFocus)
- scenario: Open a context menu from a focused button, then conditionally unmount ContextMenuHost while keeping the opener mounted. The focused panel disappears and focus falls to the body. The effect cleanup only unsubscribes, so it never restores the still-connected opener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus restoration requires a host close notification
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

<!-- done: 11 findings, files read: 16 -->
