## Returning a HistoryList story control to its original value restores a stale row pick
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)
- scenario: With Current at 2, pick row 4, then change Current to 3 and back to 2. The list selects row 4 again when the control returns to 2, although the control change should select row 2.
- evidence: read
- severity: low
- fix: packages/ui/src/components/HistoryList/HistoryList.stories.tsx
- size: function
- cause: A control-value comparison retains stale local state.
- confidence: sure

## HistoryList misses row moves that preserve the list's total height
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)
- scenario: While the current row is visible at the lower edge, a label above it grows by one line and a label below it shrinks by a line in the same update, with the same entry IDs and current index. The current row moves out of view, while both observed boxes keep their dimensions and the layout effect does not rerun.
- evidence: read
- severity: low
- fix: packages/ui/src/components/HistoryList/HistoryList.tsx
- size: function
- cause: Resize observation covers aggregate boxes only.
- confidence: sure

## Both-mode galleries lose the selected Forge theme inside each mode scope
- where: packages/ui/src/components/Foundations/modeScope.story.tsx:14 (ModeScope)
- scenario: Select Interstellar in Forge and open Foundations Colors or Icon BothModes. The frame applies Interstellar through applyTrialTheme without a ThemeProvider, so ModeScope takes its bare data-wzl-mode path. Its children get built-in mode declarations where those match and inherit other values from the frame's single mode. Neither panel is guaranteed to show the selected theme resolved for its own mode.
- evidence: read
- severity: medium
- fix: apps/forge/forge.frame.tsx, packages/ui/src/components/Foundations/modeScope.story.tsx
- size: design
- cause: Forge applies a DOM theme without publishing the context the mode scopes consume.
- confidence: sure

## Color swatches show raw currentColor expressions in place of hex values
- where: packages/ui/src/components/Foundations/colors.story.tsx:28 (ThemedSwatch)
- scenario: Open the Colors story with the built-in theme and inspect --wzl-fg-muted. The chip paints a resolved color, but its label shows the raw rgb(from currentColor ...) expression because reading the custom property succeeds and toHexWithAlpha rejects currentColor expressions.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/colors.story.tsx
- size: line
- cause: The readout prefers the custom property text to the painted background color.
- confidence: sure

## Icon proof galleries overflow narrow previews
- where: packages/ui/src/components/Icon/Icon.gallery.stories.module.css:3 (.sheet)
- scenario: Open an AtProofSize story in a 320px-wide preview. Even before outer story padding, the 280px minimum track and 48px sheet padding need 328px, so the proof grid overflows horizontally instead of fitting the preview.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/Icon.gallery.stories.module.css
- size: line
- cause: The grid's minimum track width ignores available space.
- confidence: sure

## Strong text at the end of emphasis consumes the outer closing star
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:120 (unitEnd)
- scenario: Render `*use **this***`. Scanning the emphasis body recognizes the inner strong span, but its last-run rule takes the final two stars and advances to end of input. The outer emphasis fails, and reparsing from the inner opener leaves stray stars instead of rendering “use this” in emphasis with “this” also in strong.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: design
- cause: Nested strong scanning allocates the closing run without accounting for the outer delimiter.
- confidence: sure

## An unterminated tilde run can make inline scanning quadratic
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:241 (closesAt)
- scenario: Paste prose beginning with `~~word!` followed by a long uninterrupted tilde separator and then `next` directly after it. Each candidate closer in the run follows punctuation and scans the remaining run to find the same following word, which disqualifies the closer. A sufficiently long pasted run stalls synchronous rendering despite the memoized walk.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: Delimiter run endpoints are recomputed from each position in the run.
- confidence: sure

## HistoryList can hide the beginning of a newly selected tall row
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:59 (HistoryList)
- scenario: Jump forward to a row whose ReactNode label contains a nested list taller than the 240px history box. When its top is below the viewport, revealInBox aligns its bottom, leaving the beginning of the selected entry and its label above the viewport. A row that cannot fit needs a deterministic reveal position that exposes its beginning.
- evidence: read
- severity: low
- fix: packages/ui/src/revealInBox.ts
- size: function
- cause: The reveal calculation assumes the row fits inside the scroller.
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
<!-- done: 8 findings, files read: 28 -->
