## Choosing an action can discard the value still being edited
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:81 (OpenPanels)
- scenario: Edit a number or text row and select a closing action without moving focus off the input first, for example by clicking an ordinary div action row on a platform where the input retains focus. The action decision closes the controller before invoking the host close callback. Both the resulting focus-restoration blur and the teardown flush call setters on a closed controller, so the action can run with the previous value and the edit disappears. Flush pending edits before the controller closes and runs the action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/menu/src/controller.ts
- size: design
- cause: draft flush follows controller shutdown
- confidence: sure

## Leaving a submenu can discard an active field draft
- where: packages/ui/src/components/Menu/menuParts.ts:27 (useMenuDraft)
- scenario: Open a submenu, focus its text field, change the text, then move the pointer across a different parent row without clicking. The hover transition removes the submenu and the field's layout cleanup only unsubscribes. DOM removal does not deliver the React blur the field relies on, and later closing the root cannot flush that now-unregistered draft. Commit the edit when the submenu disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: function
- cause: field cleanup unregisters without flushing
- confidence: sure

## A keyboard composition key can operate the menu
- where: packages/ui/src/components/Menu/MenuPanel.tsx:67 (MenuPanel)
- scenario: While an IME composition is active with focus on the menu panel, Enter can confirm the composition and also run the highlighted action or open an editor. The composing-key guard is confined to descendant fields, so the panel passes a composing Enter to its own activation or to the controller. Leave composing events to the input method.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: IME guard runs only for descendants
- confidence: likely

## Tab out of an editor leaves the menu open without keyboard control
- where: packages/ui/src/components/Menu/MenuPanel.tsx:63 (MenuPanel)
- scenario: Open a text or number row's input and Tab to a control after the menu portal. The descendant-key branch returns without routing Tab to the controller, and dismissal does not watch focus leaving the menu. The menu remains on screen while subsequent keys go to the outside control. A Tab that leaves the menu should dismiss it just as Tab from a panel does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: field key path bypasses Tab dismissal
- confidence: sure

## Closing a menu can commit an earlier number that the user erased
- where: packages/ui/src/components/Menu/MenuValue.tsx:25 (MenuNumberValue)
- scenario: Change a value from 10 to 20, erase the input, and have the host close or replace the menu before the field blurs. UnitField sends no onInput for empty or unparseable text, so the teardown writes the cached 20. Normal blur of the same empty draft restores 10. The same live-value cache also misses offset syntax such as +=2 that UnitField accepts on blur.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/useUnitTyping.ts
- size: design
- cause: last parseable preview used as final draft
- confidence: sure

## A nested context-menu handler can overwrite the inner menu
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: Attach handlers for registered menus to an editor and a nested element in that editor. Right-click the nested element. Its handler opens the inner menu and prevents the native default, then the bubbling event reaches the outer handler, which ignores defaultPrevented and replaces it. If the outer menu resolves empty it instead closes the one that just opened.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled contextmenu events are processed again
- confidence: sure

## A button-anchored menu stays at its old viewport position while its button scrolls
- where: packages/ui/src/components/Menu/MenuPanel.tsx:161 (usePlacement)
- scenario: Open a Bar menu from a button in a scrollable toolbar, then wheel over the menu when the scroll chains to the same scrolling ancestor, or scroll the ancestor programmatically. The button moves, but the root panel neither watches scroll nor remeasures the button because the anchor is a snapshot. The panel remains detached from its button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/menuUnder.ts, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: button anchor is measured only at open
- confidence: sure

## Submenu arrows point opposite to the opening direction in right-to-left menus
- where: packages/ui/src/components/Menu/Menu.module.css:76 (.caret)
- scenario: Open a menu in RTL with room to the left of a submenu row. The submenu opens left and ArrowLeft enters it, while the row's caret still points right. Mirror the caret with the menu's inline direction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed caret rotation
- confidence: sure

## Secondary pointer presses close a menu trigger's open menu
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:67 (useMenuTrigger)
- scenario: With a Bar menu open, right-click or middle-click its own trigger. The global outside check correctly recognizes the button as inside, but the trigger closes and marks the press to swallow a click even though the secondary press cannot produce the primary activation click. The open trigger should toggle on a primary press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: trigger press ignores the pointer button
- confidence: sure

## Moving off a submenu row onto a separator can still open it
- where: packages/ui/src/components/Menu/MenuPanel.tsx:89 (MenuPanel)
- scenario: Move across a submenu row onto the next separator or the panel padding before the 200 ms opening delay expires, then stop. Only rows report pointer movement and the panel only clears hover when the pointer leaves it altogether. The delayed submenu opens under a pointer that is no longer over its row, and the previous highlight can persist on blank space.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: function
- cause: blank areas never report hover exit
- confidence: sure

## A magnified menu can scroll inside a box taller than the visible viewport
- where: packages/ui/src/components/Menu/MenuPanel.tsx:146 (usePlacement)
- scenario: Open a long menu inside a 2× transformed overlay containing block. The CSS max-height caps the panel at 100dvh in its local units, but it can still draw two viewport heights tall. Placement measures the scaled box and pins it at the top, leaving its bottom outside the viewport. Even at the end of the internal scroll, the last rows remain below the visible part. Cap the panel's local height using the same scale as placement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css
- size: function
- cause: height cap ignores the containing block scale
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
