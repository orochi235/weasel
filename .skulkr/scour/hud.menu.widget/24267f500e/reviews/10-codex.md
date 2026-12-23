## An opacity-preserving palette can show two selected radio rows
- where: packages/hud/src/menu/colorPicker.ts:60 (withColorPickers)
- scenario: Give an alpha-enabled picker the palette ['#ff0000', '#ff000080'] and current color '#ff000080'. The palette retains both rows because it deduplicates the first as opaque, but that row preserves the current alpha when selected. Both rows consequently expose checked=true for the same color.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/colorPicker.ts
- size: function
- cause: deduplication and selection use different alpha rules
- confidence: sure

## A held number chip can start stepping a different submenu's row
- where: packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)
- scenario: Hold a chip on a number row keyed 'width', then drag to the same-direction chip on a parent panel's own 'width' row while both panels are open. The hold follows the parent chip and repeats there without a new press. A hold should end on leaving its original row.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: hold identity omits the panel path
- confidence: sure

## A redraw can move a text draft to another panel's field
- where: packages/hud/src/menu/menuWidget.ts:212 (setEntries)
- scenario: Give a parent panel and its submenu separate text rows keyed 'name'. Edit the submenu's name, then refresh the entries with both rows still present. The widget's depth-first lookup binds the draft to the earlier parent row, so further typing and commit affect the parent. The controller carries rows within their own submenu paths.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: global key lookup for a panel-local identity
- confidence: sure

## Committing a field can redirect a click to a different command
- where: packages/hud/src/menu/menuPointer.ts:99 (pressRow)
- scenario: Edit a text field whose setter refreshes the open menu, then click an action on another row. The blur commit runs the setter before pressRow dispatches by index. If the refresh inserts an action before the clicked row, the click runs the newly inserted action at the old index. A changed target should be resolved by identity or the click dropped.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuPointer.ts
- size: function
- cause: row index used after a synchronous user callback
- confidence: sure

## A release can activate a row after the press started on menu padding
- where: packages/hud/src/menu/menuPointer.ts:67 (createMenuPointer)
- scenario: Press the panel's top padding or scroll chevron, drag onto an action, and release. The press arms selection despite starting over no row, so the release runs the action. A press outside the rows should not start a row activation.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuPointer.ts
- size: function
- cause: arming only excludes number chips
- confidence: sure

## Scroll marks consume the entire row window on short canvases
- where: packages/hud/src/menu/menuScroll.ts:25 (rowWindow)
- scenario: Open a tall menu on a canvas one themed row high and wheel partway down. Both half-row marks are reserved, leaving no space to draw or hit any row until scrolling reaches an endpoint.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuScroll.ts
- size: function
- cause: scroll mark heights ignore available panel height
- confidence: sure

## The text input anchor follows edited rows outside the visible panel
- where: packages/hud/src/menu/menuWidget.ts:81 (createMenuTextInput)
- scenario: Start editing a text row in a scrollable menu and wheel until the row is clipped out. The HUD still exposes the row's off-panel caret rectangle to the text input bridge, so IME placement can follow a caret that is no longer visible. The text input anchor should track a visible caret or leave the hidden edit.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: text input geometry ignores the row clip
- confidence: sure

## Menu links navigate the script's window when the HUD lives in an iframe
- where: packages/hud/src/menu/menuWidget.ts:157 (createMenuWidget)
- scenario: Parent-page code attaches a HUD to a canvas in a same-origin iframe. Choosing a menu item with a relative href calls location.assign on the parent page, replacing that page and resolving the URL against it. The menu belongs to the iframe's canvas window, which attachMenuHost already uses for dismissal.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: navigation uses the global window instead of the HUD's window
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
