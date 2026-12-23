## Returning a story control to its previous value restores an old row pick
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)
- scenario: Start at Fill (2), pick Move, set the current control to 1, then set it back to 2 → Move becomes selected again instead of Fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale pick retained across control changes
- confidence: sure

## The history observes the list wrapper instead of the individual rows
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)
- scenario: In a capped history, a label above the current row expands when an image loads while a label below it collapses by the same height, with the entry IDs and current index unchanged → the current row moves out of view but neither observed box changes size. The current row should be revealed after its position changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize observation stops at the ItemList wrapper
- confidence: sure

## A first visit can show stale theme values beside correctly styled swatches
- where: packages/ui/src/components/Foundations/themeEdits.story.ts:7 (useThemeEdits)
- scenario: Open Colors with a custom theme whose day rule has yet to be inserted → the swatches read computed values in their child layout effects, then their ModeScope providers insert the styles in parent layout effects. The mutation observer is attached in a passive effect after both, so the new chip color can appear with an old value until a later edit. Font cards can likewise read before a newly mounted ancestor provider has applied its theme.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/colors.story.tsx, packages/ui/src/components/Foundations/fontFamilies.story.tsx
- size: function
- cause: initial reads precede stylesheet installation and observer registration
- confidence: sure

## The size scale ignores the active theme's font-size tokens
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:96 (TextView)
- scenario: Change density in the Foundations Text story → the Size scale still shows the same seven hard-coded sizes. For example, the default theme's medium size is 15px at normal density and 18px at its larger density, neither of which the scale shows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: samples use fixed pixel sizes
- confidence: sure

## The proof gallery overflows narrow viewports
- where: packages/ui/src/components/Icon/Icon.gallery.stories.module.css:25 (.proof)
- scenario: Open AtProofSize in a 320px viewport → the 280px minimum column plus 48px padding needs 328px even before any story-frame padding. The grid should fit the viewport, with the 240px glyph still visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: grid track minimum exceeds available inline space
- confidence: sure

## An emphasis span starting with strong text drops its outer formatting
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:80 (InlineScan.matchAt)
- scenario: Render `***Save** before closing*` → the triple-mark branch cannot find a triple close, the strong branch takes the first two stars and puts a literal star before Save, and the final star stays visible. The full phrase should be emphasized with only Save in strong text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlapping opening delimiters are consumed at the wrong nesting level
- confidence: sure

## A supplementary-plane symbol after a closer prevents emphasis from closing
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:250 (InlineScan.plainAt)
- scenario: Render `*Ready!*😀` → the closing star follows punctuation, so lookahead checks the emoji. Its high surrogate is treated as a word character and the stars remain literal. The symbol should behave like a BMP symbol in the same position and let the emphasis close.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closer lookahead classifies UTF-16 code units instead of code points
- confidence: sure

## A long delimiter run followed by text can stall inline parsing
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:243 (InlineScan.closesAt)
- scenario: Paste a line starting with `**Note ` followed by a long pasted run of asterisks immediately before a word → each candidate strong closer inside the run searches to the same run end and is then rejected because a word follows. Work grows quadratically in the run length despite memoization of body walks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated uncached delimiter-run scans
- confidence: sure

## Current-color swatches show the formula in both columns instead of the rendered colors
- where: packages/ui/src/components/Foundations/colors.story.tsx:29 (ThemedSwatch)
- scenario: Open Colors and inspect the default theme's foreground-muted swatches → the chip resolves `rgb(from currentColor r g b / 0.7)` against the local text color, but the caption reads the raw custom property and falls back to that same formula in both columns. The captions should report the resolved night and day colors, including alpha.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readout prefers unresolved custom-property text to computed background
- confidence: sure

## Files read

packages/ui/src/components/Foundations/Foundations.stories.tsx
packages/ui/src/components/Foundations/colors.story.tsx
packages/ui/src/components/Foundations/fontFamilies.story.tsx
packages/ui/src/components/Foundations/modeScope.story.tsx
packages/ui/src/components/Foundations/section.story.tsx
packages/ui/src/components/Foundations/themeEdits.story.ts
packages/ui/src/components/FpsMeter/FpsMeter.module.css
packages/ui/src/components/FpsMeter/FpsMeter.stories.tsx
packages/ui/src/components/FpsMeter/FpsMeter.tsx
packages/ui/src/components/FpsMeter/fpsAverage.ts
packages/ui/src/components/FpsMeter/index.ts
packages/ui/src/components/HistoryList/HistoryList.module.css
packages/ui/src/components/HistoryList/HistoryList.stories.tsx
packages/ui/src/components/HistoryList/HistoryList.tsx
packages/ui/src/components/HistoryList/index.ts
packages/ui/src/components/Icon/Icon.gallery.stories.module.css
packages/ui/src/components/Icon/Icon.gallery.stories.tsx
packages/ui/src/components/Icon/Icon.tsx
packages/ui/src/components/Icon/actionIcon.ts
packages/ui/src/components/Icon/iconFromData.ts
packages/ui/src/components/Icon/index.ts
packages/ui/src/components/Icon/layers.ts
packages/ui/src/components/Icon/placeholder.ts
packages/ui/src/components/Icon/resolveIcon.tsx
packages/ui/src/components/InlineMarkdown/InlineMarkdown.stories.tsx
packages/ui/src/components/InlineMarkdown/InlineMarkdown.tsx
packages/ui/src/components/InlineMarkdown/index.ts
packages/ui/src/components/InlineMarkdown/inlineScan.ts

<!-- done: 9 findings, files read: 28 -->
