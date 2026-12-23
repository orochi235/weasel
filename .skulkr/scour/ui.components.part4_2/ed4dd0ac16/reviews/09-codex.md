## History story restores an old pick when the current control returns to its previous value
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)
- scenario: Start at the default current 2, click Move (3), then change the current control to 1 and back to 2. The story selects Move again because the old pick from 2 was retained. The latest control change should select Fill (2).
- evidence: read
- severity: low
- size: function
- cause: stale pick retained across control changes
- confidence: sure

## History misses row resizes inside its capped scroller
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)
- scenario: In a long history with the current row visible, an earlier label wraps to more lines while another later label shrinks by the same height, for example when their text is updated at unchanged IDs in a fixed-width panel. The current row can move out of view while the capped scroller and the ItemList wrapper retain their sizes. The observer watches those two boxes and misses the row resize that should trigger a reveal.
- evidence: read
- severity: medium
- size: function
- cause: observes the list wrapper instead of its rows
- confidence: sure

## Foundations can show stale token labels on first render
- where: packages/ui/src/components/Foundations/themeEdits.story.ts:7 (useThemeEdits)
- scenario: Open Colors with a custom theme whose light selection has not been applied elsewhere in this document. The child swatch reads computed styles in its layout effect before ModeScope's ThemeProvider installs the light rules in its own layout effect. The chip then uses the new CSS, but the observer subscribes after the installation and the label holds the initial value until a later mutation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Foundations/colors.story.tsx, packages/ui/src/components/Foundations/fontFamilies.story.tsx
- size: function
- cause: initial sampling precedes ancestor layout effects and subscription follows them
- confidence: sure

## Strong text closes inside nested strikethrough
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:207 (InlineScan.walk)
- scenario: Render `**see ~~old **word** here~~ now**`. The outer bold span closes at the opening stars of the bold word inside the strikethrough. The line should render as one bold span containing the struck phrase with its nested bold word.
- evidence: read
- severity: medium
- size: function
- cause: strong scan treats nested strikethrough as plain text while looking for its closer
- confidence: sure

## Emoji at the end of a glob are mistaken for emphasis text
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:238 (InlineScan.closesAt)
- scenario: In `Match images/*scan📄*.png`, the first wildcard passes the opener check because it precedes a letter. The second wildcard closes emphasis because the code tests only the low surrogate of 📄 for punctuation or symbols. The story promises globs stay as written, and the corresponding BMP symbol in `images/*scan★*.png` keeps both wildcards.
- evidence: read
- severity: low
- size: function
- cause: closer tests a UTF-16 code unit instead of a Unicode code point
- confidence: sure

## History reveal can scroll to a marker rendered inside the empty placeholder
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:58 (HistoryList)
- scenario: Render an empty history at current 0 with an empty-state activity preview whose first item has `data-row-index={0}`. If that item sits below the scroller's viewport, the history scrolls to it even though it has no states to reveal. The ItemList empty wrapper is neither a history nor a row boundary, so the preview's marker passes the ownership search.
- evidence: read
- severity: low
- size: line
- cause: reveal searches empty-state content for row markers
- confidence: sure

## Proof-size icon gallery overflows a narrow preview
- where: packages/ui/src/components/Icon/Icon.gallery.stories.module.css:3 (sheet)
- scenario: Open AtProofSize in a 320px-wide preview. The sheet's 48px horizontal padding leaves at most 272px for its grid, but proof mode imposes a 280px minimum track. The track overflows the available space even though the 240px proof glyph fits.
- evidence: read
- severity: low
- size: line
- cause: minimum track size ignores the available inline width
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
