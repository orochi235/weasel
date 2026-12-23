## Committing one text row can make the same click activate a different row
- where: packages/hud/src/menu/menuPointer.ts:98 (pressRow)
- scenario: Edit a text row whose setter refreshes the open menu, then click an adjacent command. If the refresh inserts a row before the command, leave commits the edit and refreshes the controller before press uses the old index. The click can run the command now occupying that index. A click on a second text field can likewise start an edit on the superseded entry object and draw no caret in the replacement field.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuPointer.ts
- size: function
- cause: positional target reused across a setter callback
- confidence: sure

## A chip hold can transfer to an unrelated number row with the same key
- where: packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)
- scenario: Put an `opacity` number row in each of two submenus whose panels are both clamped to the full canvas height. Hold the first submenu's increment chip, then use the keyboard to close that submenu and open the second before the repeat ticks. If the second chip occupies the same position, the timer steps the other value. The hold should end when its branch disappears.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: chip identity omits its submenu path
- confidence: likely

## Redrawing the menu can move a text draft to an unrelated field
- where: packages/hud/src/menu/menuWidget.ts:212 (createMenuWidget.setEntries)
- scenario: Give two sibling submenus a text field keyed `name`, open the second and edit it, then refresh the menu's entries. The global depth-first lookup follows the first submenu's field. When the controller carries the second submenu forward, leaveHidden commits the draft to the first submenu's setter because that field is outside the open stack.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: draft lookup ignores ancestor keys
- confidence: sure

## A menu refresh resets a color that the picker was holding
- where: packages/hud/src/menu/colorPicker.ts:58 (withColorPickers)
- scenario: Open a writable color row with an initial value of `#000000`, choose red, then call setEntries to refresh an unrelated command while preserving that color entry and its initial value. The picker changes back to black. The controller's carry logic sees the generated submenu and swatch rows, while setColor stores against the original color entry that is absent from both transformed trees. The same refresh preserves an ordinary text or number row's held value.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/colorPicker.ts, packages/hud/src/menu/menuWidget.ts
- size: design
- cause: held color identity omitted from controller reconciliation
- confidence: sure

## A tall menu can lose all usable rows while it is scrolled
- where: packages/hud/src/menu/menuScroll.ts:29 (rowWindow)
- scenario: Open a long menu in a short embedded canvas whose height is 20 px with 24 px menu rows. At an intermediate scroll offset, each scroll mark reserves 12 px, leaving a negative-height row window. No row can pass rowUnder anywhere in the panel. The marks need to yield enough space for a visible, hit-testable part of a row.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuScroll.ts
- size: function
- cause: scroll mark sizes ignore viewport height
- confidence: sure

## Labels with repeated whitespace can be ellipsized at their natural panel width
- where: packages/hud/src/menu/panelCommands.ts:124 (fitRows)
- scenario: Open a menu whose longest label is `Rename       selected layers`. Panel measurement collapses those spaces to one, but fitting uses the original string. The label can lose its final words even with ample canvas width. The HUD should fit and draw the same normalized label it measures.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/panelCommands.ts
- size: line
- cause: inconsistent whitespace normalization
- confidence: sure

## A link in a menu on an iframe canvas navigates the wrong window
- where: packages/hud/src/menu/menuWidget.ts:157 (createMenuWidget)
- scenario: Mount the HUD on a same-origin iframe canvas from the parent document, then choose a menu item with a relative href. Dismissal uses the canvas window, but the item's link resolves against and navigates the parent window. It should resolve and navigate in the iframe that owns the menu.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: link navigation uses the ambient window
- confidence: sure

## A replacement menu can restore focus to the widget that preceded an earlier menu
- where: packages/hud/src/menu/attachMenuHost.ts:87 (attachMenuHost.step)
- scenario: Open a menu from widget A and edit a text row whose setter focuses widget B. Open a replacement menu while editing. Dropping the first menu commits the edit and focuses B, then the replacement takes focus. Closing the replacement focuses A because its return target still comes from the first menu, even though B held focus when the replacement took it.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: return target survives a focus change during replacement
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

<!-- done: 8 findings, files read: 10 -->
