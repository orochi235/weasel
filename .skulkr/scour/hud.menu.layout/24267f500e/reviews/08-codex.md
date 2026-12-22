## HUD panel geometry survives a change to the text engine
- where: packages/hud/src/menu/placePanels.ts:60 (createPlacer)
- scenario: Open a menu with Arabic labels before registering the shaper or bidi engine, then register it while the menu stays open. Even on the next HUD draw, the placer reuses the pre-registration widths and columns for the same entries. The newly shaped labels need the panel and its columns to be measured again.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: placement and draw dependencies omit text engine generation
- confidence: sure

## A wide menu puts trailing controls outside the HUD
- where: packages/hud/src/menu/placePanels.ts:83 (createPlacer)
- scenario: Open an LTR menu on a narrow canvas with a long user-provided row label and a number row. Intrinsic measurement can yield a panel wider than the canvas. Placement shifts it to x=0, but the plus chip at its trailing edge can still sit entirely outside the canvas. The visible panel needs to fit the available width and keep its controls reachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only height is constrained
- confidence: sure

## Localized numbers can be ellipsized with enough canvas space to display them
- where: packages/hud/src/menu/valueRows.ts:31 (numberCell)
- scenario: Set the widget locale to a locale that renders a configured number value or bound wider than the default-locale form, for example with wider localized digits and a suffix. Measurement and chip geometry use the default locale, while numberCommands formats with the widget locale, so the value can be truncated even when the canvas has ample space for a wider cell.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/chipRepeat.ts, packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/placePanels.ts
- size: function
- cause: cell measurement omits the display locale
- confidence: sure

## Trailing spaces can hide the caret at the end of a text value
- where: packages/hud/src/menu/valueRows.ts:147 (fieldLine)
- scenario: In an LTR menu, edit an English value and type several spaces at the end. Right alignment hangs the spaces beyond the text's right edge. The caret moves past the row's right clip boundary, but fieldLine only slides for overflow at the label edge, so the caret vanishes while typing continues. It should remain inside the value column.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scrolling checks only one edge
- confidence: sure

## Number truncation switches away from the supplied text measurer
- where: packages/hud/src/menu/valueRows.ts:96 (numberCommands)
- scenario: A widget supplies a measurer for its actual displayed font and steps an unbounded number to a longer value. The measurer says the formatted value exceeds the cell, but ellipsize switches to the built-in measurement, which may use estimated advances for the custom face and return the entire value or a prefix that still exceeds the cell. The fit check and prefix selection need to use the same measurement.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: ellipsis uses a different measurement source
- confidence: sure

## A text row stays editable when a redraw disables it
- where: packages/hud/src/menu/textEdit.ts:298 (createTextEditor.follow)
- scenario: Begin typing into a row and replace the menu entries with a disabled text row of the same key. The editor follows the replacement and keeps drawing a live caret and accepting changes. On Enter the ordinary controller rejects the write and the user's visible edits disappear. Disabling the row should end the active edit and prevent further input to it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement check ignores disabled state
- confidence: sure

## Collapsing a mixed-direction selection can move to the wrong end
- where: packages/hud/src/menu/textEdit.ts:174 (moveFor)
- scenario: In an LTR line containing `abשם`, click at the right edge of the Hebrew run, which places the caret before its first character with onNext set. Press Shift+Left to select that character, then press Right to collapse the selection. The anchor's affinity was lost, so its x is computed after the Latin run, to the left of the active caret. Right keeps the active caret instead of returning to the visually rightmost endpoint where the selection began.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection anchor stores only a logical offset
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/segments.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 7 findings, files read: 6 -->
