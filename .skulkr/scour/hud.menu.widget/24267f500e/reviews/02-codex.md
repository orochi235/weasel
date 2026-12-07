## The accessibility mirror omits the current page
- where: packages/hud/src/menu/accessibleMenu.ts:29 (level)
- scenario: Open a menu with a navigation item marked `current: true`. The equivalent DOM menu exposes `aria-current="page"`, but the HUD tree gives that item the same state as every other navigation item, so a screen reader cannot identify the current page.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: function
- cause: current-page state omitted from the accessibility model
- confidence: sure

## The picker marks an opaque swatch as selected for a translucent color
- where: packages/hud/src/menu/colorPicker.ts:52 (withColorPickers)
- scenario: Open a writable color row with `value: '#00000080'` and alpha editing off. The opaque black swatch is reported checked even though choosing it changes the row from half-transparent to opaque. The checked state should indicate that choosing the swatch would preserve the actual color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checked comparison drops the held color's alpha
- confidence: sure

## Reopening during a blur commit leaves two menu widgets
- where: packages/hud/src/menu/attachMenuHost.ts:42 (sync)
- scenario: Replace an open menu while its text row has a pending edit whose setter opens a follow-up menu. Removing the old widget commits the edit, so a nested sync installs the follow-up. The outer sync then installs its captured replacement over it. The follow-up remains in the HUD list and the focused replacement cannot close the host because its open object is stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sync continues with an obsolete host snapshot after removal calls user code
- confidence: sure

## A held stepper keeps writing after its submenu closes
- where: packages/hud/src/menu/menuWidget.ts:151 (createMenuWidget)
- scenario: Hold a number row's plus chip in a submenu, then press Escape or Left Arrow with the other hand without moving or releasing the pointer. The child panel disappears, but the timer keeps increasing the hidden value. A repeat should end when the chip it belongs to disappears.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: repeat validity is checked on pointer events and bounds only
- confidence: sure

## A second press off a stepper leaves the first hold running
- where: packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)
- scenario: Start a hold on a number chip, then deliver another down (for example a second contact) on a label in the same panel. The new press leaves the old timer stepping until a move or release. The hold should reflect the new press, including no hold when it lands off the chips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a press off a chip leaves the prior repeat intact
- confidence: likely

## Tab is swallowed while editing a menu text row
- where: packages/hud/src/menu/menuWidget.ts:99 (menuKey)
- scenario: Start editing a text row, type a new value, then press Tab or Shift+Tab. The editor reports the key handled while leaving the edit unchanged, so the HUD prevents default and the menu's normal Tab dismissal never runs. Tab should finish the edit and dismiss the menu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the editor consumes Tab ahead of menu navigation
- confidence: sure

## A throwing text setter interrupts widget disposal
- where: packages/hud/src/menu/menuWidget.ts:230 (dispose)
- scenario: Dismiss a menu while editing a row whose setter throws on the draft. The HUD removes it and catches the error, but the commit runs before timer cancellation and disposal, so the widget remains logically live and a pending submenu timer or held stepper can survive its removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: user callback runs before cleanup without a finally block
- confidence: sure

## The current page row is drawn at regular weight
- where: packages/hud/src/menu/panelCommands.ts:139 (panelCommands)
- scenario: Render a navigation menu with one item marked `current: true`. Its label receives the same regular-weight style as its siblings, even though the panel model uses a current-row font and the matching DOM renderer uses the theme's bold weight.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/menuEnv.ts, packages/hud/src/menu/textWidth.ts, packages/hud/src/menu/placePanels.ts
- size: function
- cause: current font is ignored when drawing and measuring text
- confidence: sure

## A tall HUD menu leaves rows below the canvas with no way to scroll to them
- where: packages/hud/src/menu/menuWidget.ts:22 (createMenuWidget)
- scenario: On a 240 px tall canvas, open the default 12-swatch color picker. Placement shifts the full-height panel to the canvas top but leaves the bottom rows, including Hex, below the edge. The widget claims wheel without handling it, and keyboard navigation does not bring the active row into view. The rows should remain reachable and visible on a short canvas.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/chipRepeat.ts
- size: design
- cause: intrinsic panel height is used without a scrolling viewport
- confidence: sure

## Pressing outside the canvas can leave the menu open
- where: packages/hud/src/menu/attachMenuHost.ts:62 (attachMenuHost)
- scenario: Open a HUD menu, then press a toolbar button outside the canvas that prevents the pointerdown default to preserve canvas focus. The HUD never receives that press and focus stays on the menu, so it remains open. An outside press should dismiss it even when the target preserves focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: window press dismissal is disabled in favor of focus changes alone
- confidence: sure

## Text-row keyboard activation ignores Space and accepts modified Enter
- where: packages/hud/src/menu/menuWidget.ts:103 (menuKey)
- scenario: Highlight an editable text row. Space does nothing while Ctrl+Enter starts editing. The shared DOM menu treats plain Space and Enter as activation and leaves Ctrl, Meta, and Alt chords out of menu activation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text activation bypasses the menu's key and modifier handling
- confidence: sure

## A long number display can draw over its stepper chips
- where: packages/hud/src/menu/panelCommands.ts:161 (panelCommands)
- scenario: Give a number row a long localized suffix such as ` milliseconds per frame`. The value is given a fixed cell, but the text command's width only controls alignment; it does not wrap or clip. The glyphs can cover both chip marks even though hit testing still treats those areas as steppers.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/valueRows.ts
- size: function
- cause: number text has an alignment box without a clip or fit policy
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

<!-- done: 12 findings, files read: 8 -->
