## Returning the story’s current control to its original value revives an old row pick
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)
- scenario: Start at Fill (2), click Move (3), then set the current control to Draw rectangle (1) and back to Fill (2). Move becomes selected again because the saved pick still matches 2, although each control change should take precedence.
- evidence: read
- severity: low
- fix: packages/ui/src/components/HistoryList/HistoryList.stories.tsx
- size: function
- cause: old pick survives a control change
- confidence: sure

## The current history row can move out of view without triggering a reveal
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)
- scenario: In a long history, expand a multiline label above the current row and collapse another by the same height below it in the same update. The current row moves down while the scroll box and its single ItemList wrapper keep their sizes. With the same current index and IDs, neither the layout effect nor the observer reveals the moved row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/HistoryList/HistoryList.tsx
- size: function
- cause: observer watches the aggregate list size only
- confidence: sure

## Emphasis ending in bold loses the outer formatting
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:124 (unitEnd)
- scenario: Render `*Read **this***`. The inner strong scan takes the final two stars of the three-star run, consuming the outer closer along with its own. The outer scan then fails, leaving a literal opening star and an extra star inside the bold text. The phrase should be italic throughout, with only “this” bold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: nested strong scan consumes the outer delimiter
- confidence: sure

## A supplementary-plane symbol makes an emphasis closer behave like it follows a letter
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:238 (closesAt)
- scenario: Render `*status 📌*now`. The scanner closes emphasis before “now” because it tests the pin emoji’s trailing surrogate as if it were a whole character. With a BMP symbol such as `★` in the same place, the documented punctuation rule rejects that closer because a word follows immediately.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: punctuation check uses UTF-16 code units
- confidence: sure

## A long unclosed delimiter run repeatedly scans its entire suffix
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:241 (closesAt)
- scenario: Paste a long decorative run of asterisks followed immediately by a word into inline prose, without any closing asterisks. Once inside the run, every candidate strong closer follows punctuation, and runEnd walks to the same word again before rejecting it. A run twice as long can take about four times the work even though the scanner promises one walk for unclosed marks.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: delimiter run endpoints are recomputed
- confidence: sure

## The color gallery can show a CSS keyword instead of the swatch’s resolved color
- where: packages/ui/src/components/Foundations/colors.story.tsx:28 (ThemedSwatch)
- scenario: Set a color token such as `--wzl-accent` to `currentColor` in Forge’s CSS variable editor. The chip paints in its inherited text color, but the readout prefers the nonempty custom-property value and prints `currentColor`, although the story promises the live color in hex. The chip’s computed background color already resolves the keyword.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/colors.story.tsx
- size: line
- cause: raw token takes precedence over resolved paint
- confidence: sure

## The icon proof grid overflows a narrow preview
- where: packages/ui/src/components/Icon/Icon.gallery.stories.module.css:3 (sheet)
- scenario: Open AtProofSize in a 320px preview. The 280px minimum column plus 48px of horizontal padding requires 328px, so the grid extends beyond the available content width. The 240px proof glyph itself fits in the available 272px.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/Icon.gallery.stories.module.css
- size: line
- cause: fixed grid minimum exceeds the available inner width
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
<!-- done: 7 findings, files read: 28 -->
