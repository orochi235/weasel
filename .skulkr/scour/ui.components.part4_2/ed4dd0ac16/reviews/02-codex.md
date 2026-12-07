## HistoryList can keep the current row outside its scroll viewport after rows change height
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:49 (HistoryList)
- scenario: In a long history, keep the same current index and replace a short label above it with a taller React node, such as a loaded thumbnail. If the scroller stays anchored to an earlier visible row, the selected row can move below the viewport. The reveal effect only tracks the current index and entry count, so it does not reveal the selected row again.
- evidence: read
- severity: low
- fix: packages/ui/src/components/HistoryList/HistoryList.tsx
- size: function
- cause: reveal ignores changes to row geometry
- confidence: likely

## Strong text prematurely closes enclosing emphasis
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Parse `*use **this** carefully*`. The opening `**` is preceded by a space, so it fails the closer check, then stops the emphasis walk outright. Only the inner strong text renders with formatting. The whole phrase should be emphasized with "this" also bold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: design
- cause: emphasis treats strong delimiters as single-star stops
- confidence: sure

## Markdown inside a link destination can break surrounding formatting
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:154 (InlineScan.walk)
- scenario: Parse `**[search](https://example.com/?q=**term**) now**`. The strong scan takes the first pair of stars in the URL as its closer, leaving a truncated link as literal text. The complete link should remain clickable within the bold phrase.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: the delimiter walk scans through link destinations
- confidence: sure

## Unclosed keyboard tags make the inline scanner rescan the entire suffix
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:36 (kbdEnd)
- scenario: Render a long one-line snippet containing thousands of literal or unfinished `<kbd>` tags and no closing tag. Every opener searches the rest of the string for the same absent closer. Work grows quadratically and runs synchronously in rendering, contrary to the scanner's single-walk guarantee for unclosed marks.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: keyboard tag lookup repeats failed suffix searches
- confidence: sure

## Invalid icon warnings retain every distinct input for the session
- where: packages/ui/src/components/Icon/iconFromData.ts:24 (iconFromData)
- scenario: In development, repeatedly load prefs with different invalid icon strings or invalid objects containing variable metadata. Every serialized value is retained in the module-level Set, even after the prefs and their views are discarded. The retained memory grows with the number and size of distinct invalid values.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/iconFromData.ts
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## Missing icon warnings retain every distinct reference for the session
- where: packages/ui/src/components/Icon/placeholder.ts:12 (warnMissing)
- scenario: In development, preview many imported documents with different qualified icon references to absent custom glyphs. Every missing reference lives in the warning Set for the lifetime of the module, even after the documents, registries and views are discarded.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/placeholder.ts
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## A semicolon-separated glob filter is partly rendered as emphasis
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:70 (opensAt)
- scenario: Parse `Match *.ts;*.js`, as in a file filter description. The first star can open because it follows a space, and the second can close because it follows a semicolon. The output emphasizes `.ts;` and leaves `.js` outside, although the scanner promises to leave globs as written.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: glob punctuation is accepted at both delimiter boundaries
- confidence: sure

## Brackets inside a link label prevent the link from rendering
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:127 (InlineScan.link)
- scenario: Parse `[About items[index]](/guide)`. The first closing bracket is taken as the label boundary, then the following bracket fails the required opening-parenthesis check. The entire Markdown remains literal instead of making "About items[index]" clickable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: label scanning stops at the first unescaped closing bracket
- confidence: sure

## The fill tint can dim the icon's original artwork
- where: packages/ui/src/components/Icon/Icon.tsx:74 (Icon)
- scenario: Register a fillable custom glyph with an outline and a solid center dot in its body. Turn on `filled` with `fillOpacity={0}`. The enclosed-region tint should disappear, but the solid dot disappears too because it inherits the root SVG's fill opacity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Icon/Icon.tsx
- size: function
- cause: shade opacity is inherited by the glyph body
- confidence: sure

## The typography story renders the UI face for the display face sample
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:141 (TextView)
- scenario: Choose a distinct Display face in Forge, keeping the UI face at Oswald. The specimen is labeled with both `--wzl-font-ui` and `--wzl-font-display`, but its samples always read the first token and remain Oswald. The text identifying the families is also hard-coded, so changing the UI, Body, or Mono face can make its description disagree with the sample.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/Foundations.stories.tsx
- size: function
- cause: combined specimen uses one token and static font descriptions
- confidence: sure

## The Foundations color readout drops transparency
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:345 (ThemedSwatch)
- scenario: Override `--wzl-accent` with `#ff000080`. The chip paints translucent red, but the displayed and copyable value is `#ff0000` because the color-input conversion explicitly discards alpha.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/Foundations.stories.tsx
- size: line
- cause: opaque color-input formatter reused for a token readout
- confidence: sure

## The Foundations color gallery omits semantic tokens it claims to show
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:300 (COLOR_TOKEN_GROUPS)
- scenario: Open Colors to compare `--wzl-surface-popover` or `--wzl-line-strong` across modes. The gallery says it shows every semantic and primitive color token, but the hard-coded rows omit both. In themes such as Platinum that define a distinct popover surface, the raised-surface row cannot serve as its specimen.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/Foundations.stories.tsx
- size: function
- cause: partial token list presented as exhaustive
- confidence: sure

## Files read

packages/ui/src/components/Foundations/Foundations.stories.tsx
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
<!-- done: 12 findings, files read: 23 -->
