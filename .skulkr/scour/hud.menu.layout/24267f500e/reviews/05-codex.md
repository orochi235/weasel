## Editing can leave the caret inside a grapheme and split it on the next deletion
- where: packages/hud/src/menu/textEdit.ts:94 (splice)
- scenario: In `👩👩`, put the caret between the emoji and insert a zero-width joiner through composition. It joins both emoji into one cluster, but the caret remains between the joiner and the second emoji. Backspace then removes only the first emoji and the joiner, leaving the second emoji. The caret should land at a boundary of the new cluster so deletion operates on the whole cluster.
- evidence: read
- severity: low
- fix:
- size: function
- cause: caret offset computed before resegmentation
- confidence: sure

## An unset number at its minimum shows an enabled minus chip that does nothing
- where: packages/hud/src/menu/valueRows.ts:56 (numberCommands)
- scenario: Open a number row with no initial value, min 0, max 10, and step 1. Both chips draw in the enabled color because the value is undefined. Pressing minus uses 0 as its starting value in the controller and cannot decrease it. The chip should be muted using the same starting value that the step handler uses.
- evidence: read
- severity: medium
- fix: packages/menu/src/numberValues.ts
- size: function
- cause: step availability bypasses the unset value baseline
- confidence: sure

## Long formatted numbers draw over their step chips
- where: packages/hud/src/menu/valueRows.ts:61 (numberCommands)
- scenario: A number row formats a large value with decimal places and a suffix, such as `123456789.123456 km`. Its value cell stays two row-heights wide. The command supplies that width only for alignment, so the renderer centers the full over-wide text across the chips, whose hit areas remain unchanged. The text should stay in the value cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alignment width used without clipping or fitting
- confidence: sure

## Clicking mixed-direction text cannot select some caret offsets
- where: packages/hud/src/menu/valueRows.ts:109 (caretAt)
- scenario: With bidi enabled and equal glyph advances, edit `abשם`. Offset 2 (between Latin and Hebrew) and offset 4 (the logical end) both map to the visual edge after the Latin run. The strict nearest-distance comparison always selects 2 over 4, even for a click on the left side of the last logical Hebrew letter where an insertion should append to the text. Hit testing needs to resolve the clicked run and edge.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts
- size: design
- cause: coincident bidi edges collapsed to the first logical offset
- confidence: sure

## Arrow keys move the caret in the opposite visual direction in right-to-left text
- where: packages/hud/src/menu/textEdit.ts:140 (moveFor)
- scenario: With bidi enabled, open a text row containing `שלום`. The caret starts at the visual left end. ArrowRight leaves it there, while ArrowLeft moves it right. Physical left and right arrows should navigate in those directions, including when collapsing a selection.
- evidence: read
- severity: medium
- fix: packages/hud/src/menu/typedLine.ts, packages/hud/src/menu/valueRows.ts
- size: design
- cause: physical arrow keys mapped to logical offset direction
- confidence: sure

## Measuring unbroken text counts an invisible soft hyphen as visible width
- where: packages/hud/src/menu/textWidth.ts:18 (textWidth)
- scenario: Open a text row initialized to `co­operate` containing U+00AD, with a registered atlas face that has no soft-hyphen glyph and no bidi engine registered. The renderer gives the soft hyphen zero width on an unbroken line, while the HUD adds 0.55 em. Selection and caret positions before the hyphen shift left relative to the right-aligned glyphs, and the two visually identical boundaries on either side of the hyphen receive different positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measuring raw advances instead of rendered advances
- confidence: sure

## An open menu keeps stale placement after the canvas shrinks
- where: packages/hud/src/menu/placePanels.ts:62 (createPlacer)
- scenario: Open a 200px-wide panel at x=850 on a 1200px-wide canvas, then shrink the canvas to 950px while the menu remains open and redraw it with the same theme, font and entries. The placer reads the new bounds but returns the old rect, cutting off 100px of a panel that could fit by moving left. The draw and the controller's panel rect should reflect the new bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas dimensions missing from placement invalidation
- confidence: sure

## An overflowing label throws on platforms without Intl.Segmenter
- where: packages/hud/src/menu/textWidth.ts:33 (ellipsize)
- scenario: Draw a HUD button with a long label in a runtime without Intl.Segmenter. A label that fits draws, but a label that needs an ellipsis throws when the function attempts to construct the missing Segmenter. The HUD should truncate with the repository's grapheme fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded Segmenter construction
- confidence: sure

## The ellipsis search can skip a longer prefix that fits
- where: packages/hud/src/menu/textWidth.ts:37 (ellipsize)
- scenario: In a registered font where A, B, D and the ellipsis advance by 10px and C by 5px, give B–ellipsis a +8px kern and C–ellipsis a -3px kern. At a 32px limit, ABCD is 35px and AB… is 38px, but ABC… fits at 32px. The search probes AB… first, discards all longer prefixes, and returns A….
- evidence: read
- severity: low
- fix:
- size: function
- cause: binary search assumes monotonic widths despite kerning into the ellipsis
- confidence: sure

## Bidi caret geometry drops kerning across an unbroken soft hyphen
- where: packages/hud/src/menu/typedLine.ts:23 (runsOf)
- scenario: With bidi registered, edit `A­V` using a font with nonzero AV kerning. Bidi removes the soft hyphen and hands back the positions for A and V. The gap in the logical indices splits them into separate measured runs, so the AV pair is never measured together. The renderer keeps the soft hyphen invisible and kerns V against A, making the selection and carets disagree with the rendered text even with a measure that handles soft hyphens correctly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: removed bidi positions split otherwise contiguous measurement runs
- confidence: sure

## Word-wise deletion treats an unspaced Thai phrase as one word
- where: packages/hud/src/menu/textEdit.ts:46 (wordStop)
- scenario: In a text row containing `ภาษาไทย`, put the caret at the end and use Ctrl+Backspace off Apple or Option+Backspace on Apple. Every code point matches the word regex, so both words are deleted at once. A word operation should use the boundary before `ไทย`, as word segmentation does for Thai text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: word boundaries inferred solely from character classes
- confidence: likely

## Files read

packages/hud/src/menu/placePanels.ts
packages/hud/src/menu/textEdit.ts
packages/hud/src/menu/textWidth.ts
packages/hud/src/menu/typedLine.ts
packages/hud/src/menu/valueRows.ts

<!-- done: 11 findings, files read: 5 -->
