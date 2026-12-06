## Editing can leave the caret inside a newly formed grapheme
- where: packages/hud/src/menu/textEdit.ts:94 (splice)
- scenario: In a field containing a lone regional indicator 🇸, press Home and insert 🇺. The draft now contains the single flag cluster 🇺🇸, but the caret is at code-point offset 1. Backspace then removes only 🇺 and leaves 🇸, instead of deleting the whole flag next to a caret on a valid boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: splice preserves the pre-segmentation insertion offset
- confidence: sure

## Left and Right move the caret in the opposite direction in Hebrew text
- where: packages/hud/src/menu/textEdit.ts:140 (moveFor)
- scenario: With bidi registered, start editing שלום. The caret starts at the visual left edge. ArrowRight cannot advance past the logical end, and ArrowLeft moves the caret visibly right. The unmodified arrow keys should move the caret in their screen directions.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: horizontal movement uses logical grapheme order
- confidence: sure

## Truncating a label throws on platforms without Intl.Segmenter
- where: packages/hud/src/menu/textWidth.ts:33 (ellipsize)
- scenario: In a browser without Intl.Segmenter, draw a list row or button with an English label long enough to overflow but enough room for the ellipsis. The draw calls the missing constructor and throws instead of returning a shortened label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded Segmenter construction
- confidence: sure

## Text measurement counts invisible soft hyphens toward the width of a label
- where: packages/hud/src/menu/textWidth.ts:18 (textWidth)
- scenario: Draw an unwrapped label containing a discretionary hyphen, such as "co\u00ADoperate", in an atlas face without a soft-hyphen glyph. The renderer leaves that code point at zero width, but the HUD adds 0.55 em. A button whose label fits by the renderer's metrics can therefore add an ellipsis.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing-glyph width applied to a discretionary break
- confidence: sure

## Trailing spaces shift the HUD caret away from the displayed text
- where: packages/hud/src/menu/typedLine.ts:49 (typedLine)
- scenario: Type "A " and press Left once. The renderer aligns the A to the right edge and hangs the space past it. The HUD aligns the entire measured string there, placing the caret one space advance left of the actual boundary after A. Selection bands and click targets get the same offset.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/valueRows.ts
- size: design
- cause: caret alignment includes whitespace the renderer hangs
- confidence: sure

## Caret and selection edges miss kerning adjustments inside a word
- where: packages/hud/src/menu/typedLine.ts:56 (typedLine)
- scenario: Type AV in a face with negative A–V kerning, then select just A. The renderer adds the kerning adjustment to A's cell width, but the selection ends at the width of A measured in isolation. The band extends into V's cell by the size of the adjustment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: isolated prefix measure drops kerning across the caret
- confidence: sure

## Clicking the start of a right-to-left run inserts inside the run
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: With bidi registered, edit "abשם" and click near the visual right edge of ש, the first logical Hebrew letter. Its before-edge corresponds to offset 2, but xAt(2) yields the edge after b. The nearest available edge is offset 3, so typing X inserts between ש and ם instead of before ש.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts, packages/hud/src/menu/textEdit.ts
- size: design
- cause: hit testing considers only one visual edge per logical offset
- confidence: sure

## Long formatted numbers overlap their step chips
- where: packages/hud/src/menu/valueRows.ts:61 (numberCommands)
- scenario: Show a number such as 1000000 with the supported custom suffix "milliseconds" in a default-size HUD menu. Its centered text exceeds the two-row-height value cell. The supplied width only aligns the text, so it draws across the minus and plus chips instead of staying in the value cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-width alignment box without overflow handling
- confidence: sure

## A blank bounded number row shows an active minus chip that cannot step
- where: packages/hud/src/menu/valueRows.ts:56 (numberCommands)
- scenario: Open a number row with value undefined, min 0, max 10 and step 1. Both chips draw in the active color, but the press handler tests the minus step from the fallback of 0 and immediately blocks it. The minus chip should draw muted.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/chipRepeat.ts
- size: function
- cause: drawing skips the bounds check for an unset value
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 9 findings, files read: 5 -->
