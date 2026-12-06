## Caret can land inside a grapheme after an insertion or deletion joins its neighbors
- where: packages/hud/src/menu/textEdit.ts:96 (splice)
- scenario: Put the caret between the two emoji in `👩👩`, then insert a zero-width joiner with the text input. The new draft is the single cluster `👩‍👩`, but the caret is before the second woman, inside the cluster. Backspace from there removes the first woman and joiner instead of deleting the whole cluster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret offset computed before segmenting the changed draft
- confidence: sure

## Arrow keys move in the opposite visual direction in Hebrew text
- where: packages/hud/src/menu/textEdit.ts:140 (moveFor)
- scenario: With bidi enabled, type `שלום`. The caret starts on the visual left. Right Arrow should move into the text, but increments an already terminal logical offset and stays put. Left Arrow decrements the offset and moves the caret to the right.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: key navigation uses logical direction for visual movement
- confidence: sure

## Clicking at a change of text direction can insert into the wrong word
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: With bidi enabled, click just inside the visual right edge of the Hebrew run in `abשם`. The edge before `ש` should target logical offset 2, but `typedLine.xAt(2)` exposes only the edge after `b`. The nearest available offset is 3, so typing inserts between the Hebrew letters.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: hit testing only uses one caret position per logical boundary
- confidence: sure

## A long number can overwrite its step chips and label
- where: packages/hud/src/menu/valueRows.ts:60 (numberCommands)
- scenario: A number row displays `123456789012345` in a typical HUD font. The value box is two row heights wide and the text is centered in that width, but the command has no wrap limit or clip. Localized digits and grouping separators can run into the minus and plus chips and across the label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alignment width is used as if it clipped text
- confidence: sure

## Truncating a HUD label throws when Intl.Segmenter is unavailable
- where: packages/hud/src/menu/textWidth.ts:33 (ellipsize)
- scenario: Open a HUD window with a long title on a browser without Intl.Segmenter. If the title needs truncation and the ellipsis fits, drawing throws while constructing the segmenter. HUD text editing already handles this runtime by falling back to code-point boundaries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional segmenter construction
- confidence: sure

## A trailing space offsets the caret and selection from the rendered text
- where: packages/hud/src/menu/typedLine.ts:50 (typedLine)
- scenario: Type `A` and then a space. The renderer right-aligns the ink, with the space hanging past the alignment edge. TypedLine right-aligns the full advance including the space. Home puts the caret one space to the left of the drawn A, and selecting A paints its highlight one space to the left as well.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/valueRows.ts
- size: design
- cause: caret and renderer use different right alignment widths
- confidence: sure

## A word-delete can erase a whole Chinese phrase in one keystroke
- where: packages/hud/src/menu/textEdit.ts:43 (wordStop)
- scenario: At the end of `我喜欢中文`, press Option+Backspace on macOS or Ctrl+Backspace elsewhere. The regex classifies every character as a word character, so the key erases the whole phrase instead of backing up one word. Word navigation has the same problem with ordinary Chinese or Thai text written without spaces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: letter runs substitute for word boundaries
- confidence: sure

## Measuring a fallback glyph uses a guessed width instead of its actual advance
- where: packages/hud/src/menu/textWidth.ts:17 (textWidth)
- scenario: Use a Latin-only atlas as the HUD face on a system whose canvas fallback draws full-width Han glyphs. A string such as `中文菜单` is measured at 0.55em per missing glyph, even when the fallback draws it near 1em per glyph. Truncation can leave a title wider than its box, and edit hit testing and selection use the same short advances.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement bypasses the renderer's glyph fallback and cluster resolution
- confidence: sure

## Kerning can make ellipsis truncation skip the longest fitting prefix
- where: packages/hud/src/menu/textWidth.ts:36 (ellipsize)
- scenario: Truncate `ABCDE` to 29px in an atlas whose glyph advances at the chosen size are 8px each for A, B, D and E, 2px for C and 14px for the ellipsis, with −5px kerning for C followed by the ellipsis. The first probe rejects `AB…` at 30px and discards `ABC…`, although it fits at 27px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: binary search assumes monotone widths for prefixes with ellipses
- confidence: sure

## Clicking a long text value repeatedly measures every prefix
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: Click in a menu text field initialized with a long one-line value such as a generated data URL. The scan asks for the caret coordinate at every grapheme, and typedLine slices, joins, and measures the entire prefix for each coordinate. For 20,000 ASCII characters this processes about 200 million prefix characters before the click returns, even though nearly all of them are clipped from view.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: hit testing remeasures overlapping prefixes
- confidence: sure

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 10 findings, files read: 5 -->
