## Closing the menu retains the previous widget after focus moves elsewhere
- where: packages/hud/src/menu/attachMenuHost.ts:43 (sync)
- scenario: Open the menu from a focused widget, click another HUD widget to dismiss the menu, then remove the original widget. The attachment still references the removed widget through returnTo until another host notification or detach. Dismissal should release the saved focus reference once focus has moved elsewhere.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saved focus cleared only on restoration
- confidence: sure

## Menu dismissal listens on the wrong window for an iframe canvas
- where: packages/hud/src/menu/attachMenuHost.ts:61 (attachMenuHost)
- scenario: Mount a HUD canvas in a same-origin iframe using code running in the parent. An outside wheel or resize in the iframe never reaches the parent window listener, so the menu stays open. Dismissal should listen on the canvas's window, as the HUD tool does for opening presses.
- evidence: read
- severity: low
- fix: packages/hud/src/hud.ts, packages/hud/src/tool.ts
- size: design
- cause: global window used instead of canvas window
- confidence: sure

## Equivalent palette colors can be announced as multiple checked radio rows
- where: packages/hud/src/menu/colorPicker.ts:51 (withColorPickers)
- scenario: Supply a palette containing '#ff0000' and '#FF0000' and open a picker holding '#ff0000'. Both rows become checked menuitemradio entries because both normalize to the held color. The radio group should identify a single selected option. Exact duplicate palette strings also create duplicate row keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: palette identity uses raw input while selection uses normalized color
- confidence: sure

## Button-anchored HUD menus ignore the requested opening side
- where: packages/hud/src/menu/menuWidget.ts:134 (createMenuWidget)
- scenario: Open a menu with an under rectangle and side 'top', with enough space both above and below. The HUD opens it below because it passes the rectangle without the side. The same request opens above through the DOM host.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts
- size: function
- cause: anchor options omit the side
- confidence: sure

## Tall HUD menus leave lower rows outside the canvas with no way to reveal them
- where: packages/hud/src/menu/menuWidget.ts:170 (createMenuWidget)
- scenario: Open the default color picker in a 250 px-tall canvas. Its twelve swatches, separator, and Hex field exceed the canvas height. Placement can move the panel to the top but keeps its full size. Wheel input is claimed and ignored, and keyboard highlight changes never reveal the clipped rows. The lower swatches and Hex field should be reachable with the pointer and visible when selected by keyboard.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: intrinsic panel height without a scroll viewport
- confidence: sure

## A number chip keeps stepping after its submenu closes
- where: packages/hud/src/menu/menuWidget.ts:151 (createMenuWidget)
- scenario: Hold plus on a number row in a submenu, keep the pointer stationary, and press ArrowLeft to close the submenu. The scheduled repeat keeps calling the now-hidden row's setter until release, movement, or the bound. Once the chip is absent, the pointer is no longer over the held chip and repeating should stop.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: held chip target checked only on pointer events
- confidence: sure

## Tab is trapped while editing a text row
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Start editing a text or Hex row, then press Tab or Shift+Tab. The editor consumes the key while preserving the edit, so neither menu dismissal nor focus navigation occurs. Outside the editor the same menu handles Tab as dismissal. Tab should let the user leave the edit and menu and preserve the draft as on blur.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active editor consumes Tab before menu routing
- confidence: sure

## The HUD menu editor swallows the keyboard paste shortcut
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Copy a hex color, start editing the picker’s Hex row, and press Ctrl+V or Cmd+V. The editor returns handled and HUD focus wiring prevents the native paste. The hidden input also only forwards insertText and does not handle insertFromPaste. The clipboard text should replace the edit selection.
- evidence: read
- severity: medium
- fix: packages/hud/src/textInputHost.ts
- size: function
- cause: paste chord intercepted without a clipboard input path
- confidence: sure

## Reopening from a draft setter during menu replacement leaves an orphan widget
- where: packages/hud/src/menu/attachMenuHost.ts:42 (sync)
- scenario: With an uncommitted HUD text edit, open a second menu. Dropping the first widget commits its draft. If that setter synchronously opens a third menu, the nested sync attaches the third widget. The outer sync then attaches its stale second widget and overwrites the tracked reference, leaving the third widget in the HUD. The attachment should track only the latest host menu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sync uses a host snapshot across reentrant disposal
- confidence: sure

## Current-page menu rows draw exactly like ordinary rows
- where: packages/hud/src/menu/panelCommands.ts:139 (panelCommands)
- scenario: Mark the open page's item current and draw the HUD menu while a different row is highlighted. Every label uses the same font weight, so the page marker is lost even though menuFace carries the current flag and the DOM renderer draws it bold. The current row should retain its own visual marker.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuEnv.ts
- size: function
- cause: current styling used for layout metadata only
- confidence: sure

## The accessibility mirror drops the current-page state
- where: packages/hud/src/menu/accessibleMenu.ts:28 (level)
- scenario: Open a navigation menu with an item marked current. The HUD accessibility tree emits the same role and states for that item as for other pages, so assistive technology cannot identify the current page. The DOM menu exposes aria-current="page" for the same entry.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: function
- cause: current-page state omitted from mirrored node
- confidence: sure

## A programmatically opened menu ignores outside presses when the canvas lacks DOM focus
- where: packages/hud/src/menu/attachMenuHost.ts:62 (attachMenuHost)
- scenario: Open the host from a toolbar button outside the canvas while that button retains DOM focus. The HUD internally focuses the menu, but pressing a different DOM button never changes HUD focus or blurs the canvas. The menu remains open despite the documented outside-press dismissal.
- evidence: read
- severity: medium
- fix: packages/hud/src/hud.ts, packages/hud/src/domFocus.ts
- size: design
- cause: outside presses inferred only from HUD focus changes
- confidence: sure

## A failed draft commit prevents menu disposal from finishing
- where: packages/hud/src/menu/menuWidget.ts:230 (dispose)
- scenario: Edit a text row whose setter throws on invalid data, then dismiss the menu. The draft commit throws before the widget marks itself disposed, stops chip repeat, or disposes the controller. A pending submenu timer can still run after the widget is removed, and attachMenuHost can call dispose again because disposed is false. Cleanup should run even when the setter fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallible draft commit precedes unguarded cleanup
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

<!-- done: 13 findings, files read: 8 -->
