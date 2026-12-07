## Tabbing from the panel lands on a link row and disables menu keyboard controls
- where: packages/ui/src/components/Menu/MenuRow.tsx:98 (MenuRow)
- scenario: Open a menu with an enabled href row and press Tab → the native anchor receives focus, but the panel only feeds keys from the panel itself to the controller. Arrow keys no longer navigate, and Escape merely refocuses the panel. Link rows should participate in the panel's active-descendant focus model like ordinary command rows.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: native link tab stop in an active-descendant menu
- confidence: sure

## RTL submenu arrows point opposite the opening direction
- where: packages/ui/src/components/Menu/Menu.module.css:76 (.caret)
- scenario: Open an Arabic or Hebrew menu with space for the submenu on the left → positioning and keyboard controls use RTL, but the submenu caret still points right. It should point toward inline end in the menu's direction.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fixed LTR caret rotation
- confidence: sure

## An IME-owned Enter can run the highlighted menu command
- where: packages/ui/src/components/Menu/MenuPanel.tsx:70 (MenuPanel.onKeyDown)
- scenario: With the panel focused and a command highlighted, an input method delivers a candidate-confirming Enter with keyCode 229 or isComposing true → the handler can activate a value row or pass Enter to the controller and execute a command. The panel should leave that key to the input method just as it does for a focused field.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: IME guard applies only to descendant keydowns
- confidence: sure

## Switching menu-bar titles can save a number the user erased
- where: packages/ui/src/components/Menu/MenuValue.tsx:25 (MenuNumberValue)
- scenario: With idle settling disabled, type 12 into a row holding 8, erase the field, and hover a neighboring menu-bar title while the field still has focus → the old menu unmounts without a blur and saves 12. If you instead paste `+=2` as one edit and switch titles, it saves nothing. Blur or Enter would respectively revert to 8 or apply the supported relative edit and save 10.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/useUnitTyping.ts
- size: design
- cause: teardown commits the last parseable preview instead of settling the current text
- confidence: sure

## Hovering away from a submenu discards an unfinished text edit
- where: packages/ui/src/components/Menu/menuParts.ts:29 (useMenuDraft)
- scenario: Focus a text row in a submenu, type a new name, then move the pointer onto another root row without clicking → the child panel unmounts, React sends no blur, and the field only unsubscribes from the menu-wide flush. The typed name is lost even though leaving the same field by blur or closing the entire menu commits it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: drafts flush only when the whole controller is replaced or removed
- confidence: sure

## Space activates value rows in the middle of a matching typeahead query
- where: packages/ui/src/components/Menu/MenuPanel.tsx:71 (MenuPanel.onKeyDown)
- scenario: Type `layer` to highlight an editable row named `Layer Name`, then type Space while the search is still active → the panel focuses the field before the controller can extend the accepted query to `layer `. The same search continues across a space when the highlighted match is a command row.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/keyPlan.ts
- size: design
- cause: value activation runs before the controller arbitrates Space
- confidence: sure

## A parent context-menu handler overrides a successful child handler
- where: packages/ui/src/components/Menu/useContextMenu.ts:17 (useContextMenu)
- scenario: Attach the hook for a document menu to a wrapper and the hook for an item menu to a child inside it, then right-click the item → the child opens and prevents default, but the parent still calls host.open and replaces it. If the parent resolves no rows, its call closes the child menu instead. The ancestor should respect the event the child already handled.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: ignores defaultPrevented on a bubbling contextmenu event
- confidence: sure

## A consumed pointer release leaves a menu-bar menu armed
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:68 (OpenPanels)
- scenario: Press a menu-bar title, drag outside the menu and release over a surface whose pointerup handler stops propagation. The outside pointerup never reaches the window's bubble listener → the next ordinary pointerup over a menu row presses it before the corresponding click. A keep-open command can then run twice. The first release should disarm even when the other surface consumes it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: disarm depends on pointerup bubbling to window
- confidence: sure

## A secondary mouse press closes a menu trigger's active menu
- where: packages/ui/src/components/Menu/useMenuTrigger.tsx:67 (useMenuTrigger.press)
- scenario: Open a MenuButton, then right-click its trigger → the pointerdown dismisses its menu before the browser handles the secondary click. The same secondary press on a MenuBar title does not toggle the title, which checks for a primary press.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: trigger toggle ignores the pointer button
- confidence: sure

## Long row labels can push the editable value outside the viewport
- where: packages/ui/src/components/Menu/Menu.module.css:60 (.label)
- scenario: In a narrow browser window, open a menu with a long descriptive setting label followed by a number or text field → the nowrap label contributes its full width, there is no panel width cap, and placement can only shift the panel to the left edge. The field can remain past the right edge even with the panel as far left as possible.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded intrinsic width from nonwrapping labels
- confidence: sure

## A menu portaled into a popout uses the opener's document and window
- where: packages/ui/src/components/Menu/MenuPanel.tsx:37 (MenuPanel.activate)
- scenario: Pass a same-origin popout element as a MenuButton's portal container, then open a submenu or activate a number row from the keyboard → lookups in the opener's document cannot find the portaled row or field, so the submenu falls back to the origin and Enter fails to focus the field. Dismissal also listens to the opener's window, missing outside presses in the popout. The panel's owner document and window should drive these operations.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/ui/src/components/Menu/useDismiss.ts, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: ambient DOM globals are used across an explicit portal boundary
- confidence: sure

## A submenu can open after the pointer has moved onto a separator
- where: packages/ui/src/components/Menu/MenuRow.tsx:49 (MenuRow)
- scenario: Move across a submenu row and stop on the separator below it before the 200 ms hover delay expires → neither the separator nor the panel reports leaving the row, so the highlighted row's submenu opens while the pointer is over the separator. The controller treats separators as no row when told about them and would cancel the pending open.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: no hover update for non-row areas inside the panel
- confidence: sure

## Collapsing a submenu can strand keyboard focus on the page
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:118 (Panels)
- scenario: While a number or text field in a submenu is focused, hover a different command in the root panel until the submenu closes → the render suppresses panel focus because the field is still in the menu DOM, but that same commit removes the field. Focus falls to the body and the remaining menu no longer receives arrow keys. The root panel should take focus when the focused child panel disappears.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: focus preservation tests the old DOM without checking the surviving panel stack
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

<!-- done: 13 findings, files read: 16 -->
