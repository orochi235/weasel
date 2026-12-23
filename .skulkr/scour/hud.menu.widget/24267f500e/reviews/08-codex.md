## Alpha palettes can expose two checked radios for the same color
- where: packages/hud/src/menu/colorPicker.ts:60 (withColorPickers)
- scenario: An alpha picker holds #ff000080 and the palette contains #ff0000 and #ff000080 → deduplication treats the first as opaque, but at draw and activation time it inherits 80 from the held color. Both radios are checked and write the same value. The picker should offer one radio per effective color.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/colorPicker.ts
- size: function
- cause: deduplication and activation normalize against different alpha values
- confidence: sure

## A same-menu redraw forgets the color just picked
- where: packages/hud/src/menu/colorPicker.ts:58 (withColorPickers)
- scenario: Pick red in a color row that opened black, with a setter that redraws the open menu using a fresh but equivalent entry that still declares black → the swatch and Hex field revert to black. The controller holds red against the original color entry, but its redraw carry sees only the generated submenu and children, so it drops that held value. The displayed value should stay red until the incoming value changes.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/colorPicker.ts, packages/hud/src/menu/menuWidget.ts
- size: design
- cause: generated entries hide the held value's owner from controller redraw
- confidence: sure

## Committing one text field can make the same click activate a different row
- where: packages/hud/src/menu/menuPointer.ts:100 (pressRow)
- scenario: Edit a name and click the keep-open button next to it. If the name setter refreshes the menu and inserts a row before that button, leaving the edit runs the setter before the press is dispatched. The old index then invokes the row now at that index, potentially a different action. Activation should follow the clicked row's identity or be canceled if it no longer exists.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuPointer.ts
- size: function
- cause: positional hit reused after a synchronous setter
- confidence: sure

## Redrawing can transfer a text draft to a different field with the same key
- where: packages/hud/src/menu/menuWidget.ts:212 (setEntries)
- scenario: A root text row and a submenu text row both use the key name. Edit the submenu field and refresh the menu entries → the draft follows the root field, where it can be drawn and later committed to the root setter. The controller carries rows by key within their parent path, which should also govern the edit.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: global first-key lookup instead of matching the row within its submenu
- confidence: sure

## Scroll marks can hide every row in a short canvas
- where: packages/hud/src/menu/menuScroll.ts:25 (rowWindow)
- scenario: Open a long menu on a 24 px tall embedded canvas with 28 px menu rows and scroll partway → the two 14 px marks leave a row window of height -4. Pointer hits find no row anywhere and the drawing receives a negative-height clip. The marks should leave an area for content on a canvas this size.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuScroll.ts
- size: function
- cause: scroll markers reserve fixed space regardless of viewport height
- confidence: sure

## A held number chip can start changing another submenu's number
- where: packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)
- scenario: Two submenus each have a number row keyed size. Hold the first submenu's plus chip, then use the keyboard to close it and open the other submenu while the pointer stays on the corresponding plus chip. If the submenu panels occupy the same spot, as can happen when placement clamps both to the bottom edge, the next repeat changes the other submenu's number. Switching submenu paths should end the hold.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: hold identity ignores the parent submenu path
- confidence: sure

## A failed entry refresh can leave the host and widget out of sync
- where: packages/hud/src/menu/attachMenuHost.ts:83 (step)
- scenario: Refresh an open menu while a text field is losing its row and its setter throws while committing the draft. The host records the refreshed entries before asking the widget to update. The widget's controller installs the entries, but its layout subscription exits before replacing the placed panels or requesting a redraw. A subsequent notification with the same array is ignored, leaving stale hit geometry until another redraw.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/attachMenuHost.ts, packages/hud/src/menu/menuWidget.ts
- size: function
- cause: refresh commits its bookkeeping and controller state before a throwing callback completes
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
