## Clicking an outside element that leaves focus in place keeps the menu open
- where: packages/hud/src/menu/attachMenuHost.ts:59 (attachMenuHost)
- scenario: Open a HUD menu and press an external toolbar control that prevents pointerdown's default to preserve canvas focus, or an outside element while the menu was opened programmatically with DOM focus already elsewhere. The press never reaches the canvas focus listener, no HUD focus change occurs, and the menu stays open. The documented outside press should dismiss it.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: outside dismissal relies on focus changes
- confidence: sure

## Palette aliases can produce two checked radio rows
- where: packages/hud/src/menu/colorPicker.ts:51 (withColorPickers)
- scenario: Use a palette containing both '#ff0000' and '#FF0000', which can happen when combining two palettes, and choose red. Both rows compare equal after hex normalization, so both draw the selected outline and expose checked radio states. At most one row should represent the selected color.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/colorPicker.ts
- size: function
- cause: duplicate normalized swatch values
- confidence: sure

## A menu opened by a text setter during replacement leaves a stale widget on top
- where: packages/hud/src/menu/attachMenuHost.ts:39 (sync)
- scenario: Edit a text row in menu A, then have the host open B while the edit is active. If A's blur setter synchronously opens C, disposing A triggers a nested sync that mounts C. The outer sync then mounts the B it captured before disposal, overwrites the tracked widget, and focuses B. The host still reports C, B's guarded close is ineffective, and detaching only removes B. The HUD should converge on the latest host menu with a single widget.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/attachMenuHost.ts
- size: function
- cause: stale host snapshot across synchronous teardown
- confidence: sure

## A chip keeps stepping after the keyboard closes its submenu
- where: packages/hud/src/menu/menuWidget.ts:151 (createMenuWidget)
- scenario: Hold the plus chip of an unbounded number row in a submenu and press Left without moving the pointer. The submenu disappears, but the repeat timer still calls its setter until the pointer moves or releases. Removing or covering the held chip should end the hold even while the pointer is stationary.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: hold validation runs only on pointer movement or release
- confidence: sure

## Tab is swallowed indefinitely during a text edit
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Press Enter on a text row, type a new value, and press Tab or Shift+Tab. The editor claims the key without ending the edit, and the HUD prevents the browser's default. The hidden input stays focused and the value remains uncommitted on repeated Tab presses. Tabbing out should end the edit and commit through the blur behavior.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/domFocus.ts
- size: function
- cause: edit key handling consumes focus navigation
- confidence: sure

## Space cannot activate a highlighted text row
- where: packages/hud/src/menu/menuWidget.ts:103 (menuKey)
- scenario: Highlight Name with the arrow keys and press Space, as when activating a submenu or a DOM menu text field. The HUD passes Space to the controller, which has no activation effect for text, so no edit starts. Space should activate the text field just as Enter does.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuWidget.ts
- size: line
- cause: text activation checks Enter only
- confidence: sure

## Rows below the canvas edge are unreachable by pointer
- where: packages/hud/src/menu/menuWidget.ts:141 (createMenuWidget)
- scenario: Open the default color picker in a 240px-high embedded canvas. Its 12 swatches, separator, and Hex row exceed the canvas height. The placer pins the panel to the top and keeps its full height, the HUD claims wheel without moving the menu, and pointer users can never reach the bottom rows. Keyboard highlighting can also move to rows that remain offscreen. The panel should keep all rows reachable.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/panelCommands.ts
- size: design
- cause: unbounded panel height with no scrolling
- confidence: sure

## Current items lose their current-page indication in the HUD
- where: packages/hud/src/menu/panelCommands.ts:139 (panelCommands)
- scenario: Open a navigation menu with one item flagged current and another ordinary item. Both labels use the same text style, and accessibleMenu emits the same role and states for both. The current page should have a visible indication and be exposed as current to assistive technology, as it is in the DOM menu.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/accessibleMenu.ts, packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: design
- cause: current flag reaches measurement but neither output
- confidence: sure

## Clipboard shortcuts do nothing in a HUD menu text field
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Copy a hex color from elsewhere, open the HUD picker's Hex field, select its value, and press Ctrl+V or Cmd+V. The active editor treats the chord as a handled no-op, so the HUD prevents the browser paste. The hidden input also has no paste forwarding. The selected value should be replaced by the clipboard text.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/textEdit.ts, packages/hud/src/textInputHost.ts
- size: design
- cause: blanket shortcut consumption without clipboard integration
- confidence: sure

## Long formatted numbers paint over their step chips
- where: packages/hud/src/menu/panelCommands.ts:161 (panelCommands)
- scenario: Open a number row showing 12345.6789012345 with the suffix px. The panel reserves a fixed two-row-height value cell inside the chip strip, and the value command centers the full single line in that cell without clipping. The text extends across the plus and minus glyphs even with plenty of canvas space. The value and both controls should remain legible.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/valueRows.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: formatted value width ignored by chip layout
- confidence: sure

## An IME anchor stays at the old caret after a draw-time reflow
- where: packages/hud/src/menu/menuWidget.ts:216 (createMenuWidget)
- scenario: Leave a text row in edit mode while the HUD font finishes loading, changing the panel's width and caret position. Drawing replaces the panel layout, but the text-input subscriber only hears revision changes, so the hidden input and its IME candidate anchor stay at the previous caret until the next edit event. The input should move with the drawn caret.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: layout changes bypass text-input notification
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

<!-- done: 11 findings, files read: 8 -->
