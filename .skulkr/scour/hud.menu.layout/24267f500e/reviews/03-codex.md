## Unset bounded numbers draw a step chip that ignores presses
- where: packages/hud/src/menu/valueRows.ts:56 (numberCommands)
- scenario: Open an enabled number row with no value, min 0 and max 10. Both chips draw in the active color. The press handler tests the minus chip from the same fallback value as the controller, 0, and rejects the press. The minus chip should be muted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drawing bypasses the step check for unset values
- confidence: sure

## Long number strings paint over the step chips and row label
- where: packages/hud/src/menu/valueRows.ts:60 (numberCommands)
- scenario: Set an ordinary number row to a full-precision value such as 0.12345678901234567, or give it a long unit or infinity label. The renderer centers the whole string in the two-row-height alignment box without clipping or fitting it, so it can paint across both chip marks and, for longer strings, across the label. The displayed value should stay in its cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed alignment width with no overflow handling
- confidence: sure

## A click at a bidi run boundary cannot select the insertion point on both sides
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: With bidi enabled, edit abשם and click at the visual right edge of the ש cell. That edge represents logical offset 2, before ש. typedLine.xAt(2) returns the edge after b at the opposite end of the Hebrew run, so the nearest-offset scan picks offset 3 and the next character is inserted between ש and ם. The click should use the insertion edge of the glyph cell it hit.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts, packages/hud/src/menu/menuWidget.ts
- size: design
- cause: hit testing has only one visual position per logical offset
- confidence: sure

## Inserting a base character before a standalone combining mark leaves the caret inside a grapheme
- where: packages/hud/src/menu/textEdit.ts:96 (splice)
- scenario: Start with a text value consisting of a standalone combining acute accent, press Home, type e, then press Backspace. Insertion leaves the caret at code-point offset 1 inside the resulting é cluster. Backspace then removes just e and leaves the mark behind. The caret should land at a cluster boundary and Backspace should remove the whole cluster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion offset is calculated before grapheme boundaries are recomputed
- confidence: sure

## Arrow keys move in the opposite visual direction in Hebrew text
- where: packages/hud/src/menu/textEdit.ts:140 (moveFor)
- scenario: With bidi enabled, start editing שלום. The logical end is drawn at the left edge. Right Arrow stays there and Left Arrow moves the caret right. Right Arrow should move into the visible text on the right and Left Arrow should stop at the edge.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: horizontal arrow movement uses logical order regardless of visual order
- confidence: sure

## Kerning is omitted from the caret boundary before the second glyph of a pair
- where: packages/hud/src/menu/typedLine.ts:56 (typedLine)
- scenario: Edit AV in a face with negative A–V kerning. The line's total width includes the kerning, but the offset after A is measured as standalone A. The renderer adds the pair's kerning to the cell on its left, so the caret and selection edge are too far right, and clicks close to the midpoint can map to the wrong insertion point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measuring a prefix drops the kerning pair across its end
- confidence: sure

## Trailing spaces shift the caret model away from the rendered text
- where: packages/hud/src/menu/typedLine.ts:50 (typedLine)
- scenario: In a HUD text row, type a word and then spaces. The renderer right-aligns the visible word and hangs the spaces outside the alignment width. typedLine right-aligns the whole string including the spaces. As spaces are added the glyphs stay fixed while earlier caret positions, selection highlights and click targets shift left relative to those glyphs.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/valueRows.ts
- size: design
- cause: caret layout and renderer align different widths
- confidence: sure

## HUD text measurement skips the renderer's fallback glyph metrics
- where: packages/hud/src/menu/textWidth.ts:18 (textWidth)
- scenario: Edit a label containing an emoji in a primary face that lacks it, with a fallback face that draws it at an em advance. The HUD measures the emoji at 0.55 em, so the predicted text boundaries and selection disagree with the drawn cells and the measured panel columns can be too narrow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing primary glyphs receive a guessed width instead of the renderer's fallback advance
- confidence: sure

## HUD text measurement ignores shaping that changes glyph advances
- where: packages/hud/src/menu/textWidth.ts:16 (textWidth)
- scenario: Edit Arabic text with the text shaper registered, for example a font that shapes lam-alef into a narrower ligature. The HUD adds the separate nominal advances, while the renderer lays out the shaped cluster. Caret and selection positions depart from the rendered glyphs and clicks can select the wrong offset.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts, packages/hud/src/menu/valueRows.ts
- size: design
- cause: nominal code-point measurement bypasses contextual shaping
- confidence: sure

## Label ellipsizing throws on platforms without Intl.Segmenter
- where: packages/hud/src/menu/textWidth.ts:33 (ellipsize)
- scenario: On a browser without Intl.Segmenter, draw a HUD button with a label too wide for the button but enough room for the ellipsis. Ellipsizing calls the missing constructor and interrupts rendering instead of truncating via a fallback like the HUD editor's clusterStops uses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded Segmenter construction
- confidence: sure

## Clicking in a long draft measures a quadratic amount of text
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: Open a HUD text row holding a long single-line description and click near the visible end. For a single Latin run the loop tries every grapheme offset, and each xAt slices, joins and measures a prefix from the start, even for edges hidden by the clip. A 10,000-character value involves roughly 50 million character visits from candidate measurements alone, stalling an otherwise ordinary caret click.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: full prefix remeasurement at each candidate boundary
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts
<!-- done: 11 findings, files read: 5 -->
