## Text-engine changes leave open panels sized for the old layout
- where: packages/hud/src/menu/placePanels.ts:60 (createPlacer)
- scenario: Register a shaper while a menu is open with its font already loaded. Labels use new glyph advances on a redraw, but the placer reuses the panel and trailing columns sized with the old advances.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: text-engine generation missing from invalidation
- confidence: sure

## Remeasuring an open menu scrolls it back to the top
- where: packages/hud/src/menu/placePanels.ts:66 (createPlacer)
- scenario: Navigate to a row below the fold in a tall menu, then resize the canvas slightly. The highlighted row stays selected in the controller, but rebuilding placement zeros the scroll and leaves the highlight out of view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll state discarded with geometry
- confidence: sure

## A text edit can continue on a replacement row that is disabled
- where: packages/hud/src/menu/textEdit.ts:298 (createTextEditor.follow)
- scenario: Begin typing, then have menuWidget.setEntries replace the row with a disabled text row of the same key. The editor follows the replacement, and subsequent keys still change its draft even though a disabled text row should not accept input.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuWidget.ts
- size: function
- cause: replacement row eligibility unchecked
- confidence: likely

## Collapsing a bidirectional selection loses the anchor's visual side
- where: packages/hud/src/menu/textEdit.ts:174 (moveFor)
- scenario: In the line `aאב`, place the caret on the right edge of the Hebrew run (offset 1 with next-character affinity). Shift+Left selects the first Hebrew character. Right should collapse to the original right-hand edge, but the comparison places the anchor after the Latin letter on the left and leaves the caret between the Hebrew letters.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection anchor stores an offset without affinity
- confidence: sure

## Moving the caret during composition moves the composed text
- where: packages/hud/src/menu/textEdit.ts:291 (createTextEditor.place)
- scenario: Compose text over a selection, then click another position in the same HUD text row during preedit. The click changes the selection while retaining preedit, so the preview jumps to the click and composition end inserts there, leaving the originally selected text in the value.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/menuPointer.ts
- size: function
- cause: composition range shares mutable selection
- confidence: likely

## Number cell sizing ignores the locale used to draw the value
- where: packages/hud/src/menu/valueRows.ts:31 (numberCell)
- scenario: Open a number row with a localized long currency display in a HUD configured with a locale different from the default. The cell measures the default-locale strings, then can ellipsize a wider configured-locale value at its initial value or bound even when the canvas has room.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/panelCommands.ts, packages/hud/src/menu/menuWidget.ts, packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: sizing and rendering use different locales
- confidence: sure

## Typing trailing spaces can put the caret outside an LTR menu
- where: packages/hud/src/menu/valueRows.ts:147 (fieldLine)
- scenario: Type a word and then several spaces into an LTR menu text row. Trailing spaces hang right of the alignment edge, moving the caret beyond the panel's right edge. The adjustment only pushes the line right when the caret approaches the label, so the clip hides the caret.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret scrolling checks only the label-side edge
- confidence: sure

## A right-to-left value with trailing spaces shifts on entering edit mode
- where: packages/hud/src/menu/valueRows.ts:143 (fieldLine)
- scenario: In an RTL menu, start editing a Hebrew value ending in spaces. Resting text aligns its ink to the left inset and hangs the spaces farther left. Editing aligns the full advance box to the inset, shifting the visible Hebrew text right by the space widths even when the field has ample room.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resting and editing align different bounds
- confidence: sure

## Ellipsizing a number switches away from the HUD's custom measurement
- where: packages/hud/src/menu/valueRows.ts:96 (numberCommands)
- scenario: Supply a custom HUD text measure and step a number until the callback says its display is wider than the cell. The fit check uses that callback but the truncation uses the built-in font measure. If the built-in measure says the full string fits, it returns the same string the HUD just rejected.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: truncation uses a different measurement backend
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/segments.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 9 findings, files read: 6 -->
