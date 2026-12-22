## Panel widths stay stale when the text engine changes
- where: packages/hud/src/menu/placePanels.ts:59 (createPlacer)
- scenario: Open a menu with a long Arabic label, then register the shaper while it remains open → text measurement starts returning shaped widths, but the placer keeps the old column geometry and hit rectangle until another placement invalidator changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: placement cache omits text engine generation
- confidence: sure

## Remeasuring an open panel resets its scroll to the top
- where: packages/hud/src/menu/placePanels.ts:67 (createPlacer)
- scenario: Scroll a tall menu to its lower rows, then resize the canvas slightly or let a font finish loading → the same open entries jump back to the top even if the previous scroll still fits. A submenu can then be positioned from a parent row outside the visible scroll window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry invalidation discards scroll state
- confidence: sure

## Extending a selection loses the anchor's bidi edge
- where: packages/hud/src/menu/textEdit.ts:174 (moveFor)
- scenario: In `abשם`, click the right edge of the Hebrew run at offset 2 with `onNext`, Shift+Left once, then press Right without Shift → the selection should collapse to the clicked right edge. The anchor is compared at the other x for offset 2, after the Latin run, so Right leaves the caret at its current position instead.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection anchor retains only the logical offset
- confidence: sure

## A disabled replacement row still accepts draft edits
- where: packages/hud/src/menu/textEdit.ts:300 (createTextEditor.follow)
- scenario: Start typing into a text row, then refresh an open menu with the same key now disabled → the widget follows the disabled row and continues to consume text and clipboard input. Enter discards the visible draft because the controller rejects writes to disabled rows. The row should stop offering an active edit once disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit continuation skips the disabled check used at edit start
- confidence: sure

## A wide menu places its trailing controls off the canvas
- where: packages/hud/src/menu/placePanels.ts:85 (createPlacer)
- scenario: Open a menu with a number row and a long label on a narrow canvas → its intrinsic width can exceed the canvas. The placement helper pins the panel to x=0 and the widget draws the plus chip at the panel's far right, outside the canvas, so it cannot be clicked. Panel sizing and trailing control placement need to honor the available width.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/valueRows.ts, packages/hud/src/menu/menuPointer.ts
- size: design
- cause: only height is constrained during placement
- confidence: sure

## Pasting multiple lines breaks the one-line caret geometry
- where: packages/hud/src/menu/textEdit.ts:112 (insertText)
- scenario: Paste two lines of text into a HUD menu text row → the draft retains the newline, the renderer draws multiple lines, and textLine flattens their cells into the same horizontal coordinates. Pointer placement and visual arrows then move across overlapping columns from different lines. Pasted text should be normalized for the one-line editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipboard insertion preserves line breaks in a one-line field
- confidence: sure

## Trailing spaces can carry the edit caret off the right edge
- where: packages/hud/src/menu/valueRows.ts:147 (fieldLine)
- scenario: Type an English word followed by several spaces in a left-to-right menu. Trailing whitespace hangs past the right-aligned ink, so the end caret can be beyond the panel's right edge. The slide calculation only reacts to the label-side edge, leaving the caret clipped and reporting the off-panel position to the input method.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal scrolling checks only the inner edge
- confidence: sure

## Number cells are sized in a different locale from their displayed values
- where: packages/hud/src/menu/valueRows.ts:30 (numberCell)
- scenario: On an English-language page, open a HUD menu with an explicit number locale and large grouped bounds in a font where its separators or digits measure wider than the default locale's. The width reserved for the bounds can be too small, and the number painter ellipsizes a value that the measured bounds were meant to accommodate.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/placePanels.ts, packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/menuPointer.ts
- size: function
- cause: cell sizing omits the locale used to paint
- confidence: sure

## Files read
packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/segments.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 8 findings, files read: 6 -->
