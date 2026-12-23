## A text draft can move to a different submenu on redraw
- where: packages/hud/src/menu/menuWidget.ts:212 (setEntries)
- scenario: Put a text row keyed "name" under each of two separately keyed submenus, open the second submenu and type a draft, then refresh the open menu entries. The controller carries rows within their own parent path, but the editor's recursive lookup returns the first submenu's "name". leaveHidden then sees that row outside the open levels and commits the draft to the first submenu's setter. The draft should stay in the second submenu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global key lookup for a level-local row identity
- confidence: sure

## Clicking a row after editing can activate a different row
- where: packages/hud/src/menu/menuPointer.ts:99 (pressRow)
- scenario: Edit a text row, then click an item whose index changes when the text setter synchronously redraws the same open menu. pressRow captures the clicked entry, commits the text draft, then presses the old numerical index against the updated controller. Another item that moved into the index can run even though the pointer chose the original item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press index survives a reentrant entries replacement
- confidence: sure

## A held stepper can switch to a different submenu's value
- where: packages/hud/src/menu/chipRepeat.ts:63 (createChipHold)
- scenario: Give two sibling submenus mirrored layouts with a number row keyed "width". Hold the first submenu's increment chip, then use the arrow keys to close that submenu and open the second while keeping the pointer still. If the second chip lands under the pointer before the repeat wakes, the next tick calls the second submenu's setter. A press on the first row should never step the second row.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: live chip identity omits the submenu path
- confidence: likely

## A short scrollable menu can hide every row after one wheel movement
- where: packages/hud/src/menu/menuScroll.ts:25 (rowWindow)
- scenario: Open a long menu on a compact embedded canvas no taller than a menu row, then scroll to an interior position. The two half-row marks use up the whole viewport or exceed it. Drawing clips the rows away and rowUnder rejects every pointer position. Scroll indicators should leave a visible interactive area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll marks are sized independently of panel height
- confidence: sure

## Moving the caret outside the visible row window moves the native input there too
- where: packages/hud/src/menu/menuWidget.ts:82 (createMenuTextInput)
- scenario: Start editing a text row in a scrollable menu and wheel until the row is hidden. The row still exists in the controller and the edit continues, but read returns a caret rectangle derived from the unclipped row, potentially beyond the canvas. The native input position for IME is then anchored to a caret the user cannot see.
- evidence: read
- severity: low
- fix:
- size: function
- cause: input geometry ignores the menu's visible row window
- confidence: sure

## Menu links navigate the wrong window when the HUD is hosted in a frame
- where: packages/hud/src/menu/menuWidget.ts:156 (createMenuWidget)
- scenario: Attach a HUD to a same-origin iframe's canvas from the parent document and select a menu item with a relative href. Dismissal listens on the canvas window, but link activation calls the module's global window.location.assign. The parent navigates and the URL resolves against the parent's page instead of the frame's.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: navigation uses the global window instead of the host window
- confidence: sure

## Labels can show an ellipsis in a panel sized to fit their full text
- where: packages/hud/src/menu/panelCommands.ts:124 (fitRows)
- scenario: Open a menu whose widest label has several consecutive spaces, such as an imported display name "First    Draft". measureMenuPanel computes the natural width using collapsed whitespace, but fitRows ellipsizes and draws the original run. The full normalized label fits at the computed natural width while the HUD can cut off "Draft". The same mismatch applies to shortcut strings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sizing and drawing use different whitespace normalization
- confidence: sure

## Files read

packages/hud/src/menu/accessibleMenu.ts
packages/hud/src/menu/attachMenuHost.ts
packages/hud/src/menu/chipRepeat.ts
packages/hud/src/menu/colorPicker.ts
packages/hud/src/menu/menu.fixture.ts
packages/hud/src/menu/menuEnv.ts
packages/hud/src/menu/menuPointer.ts
packages/hud/src/menu/menuScroll.ts
packages/hud/src/menu/menuWidget.ts
packages/hud/src/menu/panelCommands.ts

<!-- done: 7 findings, files read: 10 -->
