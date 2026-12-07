## A press outside the canvas can leave the HUD menu open
- where: packages/hud/src/menu/attachMenuHost.ts:62 (attachMenuHost)
- scenario: Open a menu by clicking the canvas, then press a non-focusable surface elsewhere in the page while DOM focus is already outside the canvas. The menu stays open. The focus-based dismissal only sees HUD focus changes, and wireFocus only listens for presses on its own element. A press outside the menu should dismiss it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: window press dismissal disabled
- confidence: sure

## Replacing a menu during its focus-loss notification leaves an orphaned widget
- where: packages/hud/src/menu/attachMenuHost.ts:42 (sync)
- scenario: Open menu A, register a HUD focus listener that opens C once when it hears null, then open B. Removing A emits null synchronously and nested sync installs C. The outer sync resumes with the captured B and installs it too. The host holds C, so B's close callback refuses to dismiss it, and C is no longer tracked for removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale snapshot across reentrant removal
- confidence: sure

## Palette entries can report multiple checked radio rows
- where: packages/hud/src/menu/colorPicker.ts:48 (withColorPickers)
- scenario: Give a picker a palette containing the same red from two merged palettes and select red. Both entries have the same key and report checked, even though MenuItemEntry.radio describes a set held by exactly one. Show one radio choice per writable color, with unique row keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: palette rows keyed and checked without deduplication
- confidence: sure

## The accessibility tree drops the current-page marker
- where: packages/hud/src/menu/accessibleMenu.ts:29 (level)
- scenario: Put links for Dashboard and Settings in a menu and set current on Dashboard. The DOM renderer exposes aria-current="page", while the HUD tree represents both as ordinary menu items. The focused-tree mirror needs the current state to announce Dashboard as the current page.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: design
- cause: current state omitted from accessible node
- confidence: sure

## Releasing a step-chip drag over a command runs that command
- where: packages/hud/src/menu/menuWidget.ts:175 (pointer)
- scenario: Hold a number row's plus chip, move down over Delete, and release. The move stops repetition, but the chip press armed generic row selection, so release runs Delete. A press consumed by a step chip should finish without choosing a different row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared release arming for stepping and choosing
- confidence: sure

## A held chip keeps changing a value after its submenu closes
- where: packages/hud/src/menu/menuWidget.ts:151 (createMenuWidget)
- scenario: Hold a submenu's plus chip, press Escape to close that submenu, and keep the pointer still. The widget remains open and its repeat timer continues to spin the hidden entry until a move, release, or bound. Closing its panel should stop the hold.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: held chip validity checked only on pointer events
- confidence: sure

## Rows below the canvas are unreachable by pointer
- where: packages/hud/src/menu/menuWidget.ts:134 (createMenuWidget)
- scenario: Open a menu with 30 ordinary rows in a 400px-tall canvas. Placement shifts the full-height panel to the canvas top, leaving later rows clipped by the canvas. Wheel inside is claimed but provides no scrolling, and keyboard navigation can highlight an invisible row without revealing it.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: no viewport or scroll offset for oversized panels
- confidence: sure

## Tab is swallowed while editing a HUD menu field
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Start editing a text row, change the text, then press Tab or Shift+Tab. The editor leaves the draft open and reports the key handled, so wireFocus prevents native focus traversal. The field should commit on blur and let focus move as the DOM field does.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/textEdit.ts, packages/hud/src/domFocus.ts
- size: function
- cause: edit key handling consumes focus traversal
- confidence: sure

## A throwing text setter skips menu teardown
- where: packages/hud/src/menu/menuWidget.ts:230 (dispose)
- scenario: Open a submenu whose text setter rejects invalid input by throwing, edit it, and dismiss the menu while the controller has a pending submenu hover timer. The blur commit throws before the widget is marked disposed or the controller and chip hold are stopped. The pending timer still runs against the removed widget.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: teardown runs after an unguarded consumer callback
- confidence: sure

## The current row uses the same font weight as every other row
- where: packages/hud/src/menu/panelCommands.ts:142 (panelCommands)
- scenario: Render Dashboard with current set and Settings without it in a theme with distinct normal and bold faces. menuFace passes the current flag to layout, but the HUD measurement ignores the weight and drawing always passes the same font. Dashboard loses the visual marker that the DOM menu draws.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuEnv.ts, packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/textWidth.ts, packages/hud/src/menu/placePanels.ts
- size: design
- cause: current-row font weight dropped in measurement and drawing
- confidence: sure

## Closing a menu can overwrite a newer HUD focus selection
- where: packages/hud/src/menu/attachMenuHost.ts:44 (sync)
- scenario: Open a menu from widget A. Register a focus listener that focuses widget B when it hears the menu lose focus, then close the menu. hud.remove synchronously emits null, the listener focuses B, and giveBack immediately overrides B with A. The restored focus should be used only if no widget has taken focus during removal. Detach has the same sequence.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus ownership checked before reentrant removal
- confidence: sure

## The native text input stays at the old caret position after relayout
- where: packages/hud/src/menu/menuWidget.ts:216 (createMenuWidget draw)
- scenario: Start editing a row before the HUD font finishes loading, then leave the caret still while the font lands. Drawing measures and places the panel again, which can move the caret, but the text-input subscription receives no update. The hidden input and its IME candidate anchor stay at the old rect until the next edit or controller change.
- evidence: read
- severity: low
- fix: packages/hud/src/textInputHost.ts
- size: function
- cause: draw-time layout changes bypass text-input notifications
- confidence: sure

## Space cannot activate a highlighted text row
- where: packages/hud/src/menu/menuWidget.ts:103 (menuKey)
- scenario: Highlight a text row and press Space with no edit in progress. The DOM menu activates the field on Space or Enter, but the HUD only starts editing on Enter. Its controller consumes Space without activating a text field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete field activation key handling
- confidence: sure

## Screen readers miss the shortcuts displayed beside HUD menu items
- where: packages/hud/src/menu/accessibleMenu.ts:10 (labelOf)
- scenario: Open a menu with a Save item whose shortcut displays as Ctrl+S. The HUD paints the shortcut, but the accessibility tree exposes only Save. The DOM menu includes shortcut text in the accessible name, so its users can discover the binding.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/panelCommands.ts
- size: function
- cause: shortcut text omitted from accessible label
- confidence: sure

## Files read

packages/hud/src/menu/accessibleMenu.ts
packages/hud/src/menu/attachMenuHost.ts
packages/hud/src/menu/chipRepeat.ts
packages/hud/src/menu/colorPicker.ts
packages/hud/src/menu/menu.fixture.ts
packages/hud/src/menu/menuEnv.ts
packages/hud/src/menu/menuWidget.ts
packages/hud/src/menu/panelCommands.ts

<!-- done: 14 findings, files read: 8 -->
