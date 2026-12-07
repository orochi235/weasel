## Replacing or relabeling history at the same index can hide the current row
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:52 (HistoryList)
- scenario: In a scrolled history panel with wrapping labels, switch to a different document whose history has the same length and current index. Taller labels above the current row move it below the viewport. The reveal effect skips the replacement, although the current row should be visible.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reveal dependencies track only index and length
- confidence: sure

## HistoryList can scroll to a matching row inside another row's label
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:50 (HistoryList)
- scenario: Render a ReactNode label on an earlier history entry that contains a descendant with data-row-index="2", such as a nested list. With current=2, querySelector returns that descendant before the actual selected row, so the scroll goes to the wrong element.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unscoped descendant lookup
- confidence: sure

## Filled icons also dim the solid details of their glyph
- where: packages/ui/src/components/Icon/Icon.tsx:74 (Icon)
- scenario: Register a fillable icon whose body includes an opaque detail such as a solid dot, then render it with filled and fillOpacity={0}. The detail disappears along with the tint because fill-opacity is inherited from the root. The opacity is documented as controlling the tint, so the body detail should stay opaque.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: tint opacity applied to the whole SVG
- confidence: sure

## Invalid icon data accumulates indefinitely in the development warning cache
- where: packages/ui/src/components/Icon/iconFromData.ts:24 (iconFromData)
- scenario: In development, load successive generated preference schemas containing invalid, distinct icon values. Every value's full diagnostic representation remains in the module-level Set after the schema is discarded, with no limit over the lifetime of the app.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## Missing icon refs accumulate indefinitely in the development warning cache
- where: packages/ui/src/components/Icon/placeholder.ts:12 (warnMissing)
- scenario: Preview successive data-driven icon catalogs containing distinct qualified names before their tables are registered. Each missing name remains in the module-level Set after the preview is unmounted, with no limit over the lifetime of the app.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## Nested emphasis ending at the end of a strong span leaves stray asterisks
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Render `**use *this***`. The strong scan consumes the first two stars of the closing run, so its body contains the unmatched `*this` and one star remains outside. The expected output is strong text with “this” emphasized and no visible delimiters.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: first matching delimiter wins without accounting for nested emphasis
- confidence: sure

## An asterisk inside a link destination prematurely closes surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Render `*see [the glob](https://example.com/files/*.js)*`. The emphasis scan closes on the star in the URL path, so the recursive parser receives an incomplete link and the remainder of the URL appears as text. The complete link should appear inside the emphasis.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: emphasis scan looks for closers inside link destinations
- confidence: sure

## Repeated unclosed shortcut openers make the inline scanner quadratic
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:36 (kbdEnd)
- scenario: Render a pasted or generated line containing thousands of `<kbd>` openers and no `</kbd>`. Each opener searches the entire remaining suffix before the parser moves to the next one. The synchronous parse can stall the UI instead of leaving the malformed text literal in one pass.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: uncached closing-tag search
- confidence: sure

## The Colors story omits tokens it claims to cover
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:285 (COLOR_TOKEN_GROUPS)
- scenario: Open the Colors story to compare the popover surface, secondary accent, or success color in light and dark modes. The story promises every semantic and primitive color but has no rows for live tokens such as `--wzl-surface-popover`, `--wzl-secondary-base`, and `--wzl-success`.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: hard-coded color inventory drifted from the theme manifest
- confidence: sure

## Color token labels drop alpha from translucent swatches
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:345 (ThemedSwatch)
- scenario: Apply a theme that sets the displayed `--wzl-border` token to `rgba(255, 255, 255, 0.25)`. The chip uses 25% alpha, but toHex labels it `#ffffff`. Copying the displayed value yields an opaque color.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: use of an opaque color-input formatter
- confidence: sure

## The type specimen ignores the workshop's separate Display font setting
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:141 (TextView)
- scenario: In the workshop, keep the UI font at Oswald and choose a different Display font. The specimen labeled with both `--wzl-font-ui` and `--wzl-font-display` still paints every sample in Oswald, so it cannot show the selected display face.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: shared specimen only reads the first family token
- confidence: sure

## Balanced brackets in a link label prevent the link from rendering
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:126 (InlineScan.link)
- scenario: Render `[items[0]](#example)` in a parameter description. The scan stops at the inner closing bracket and rejects the link because the next character is another bracket. The whole label and its destination remain visible as punctuation instead of a link labeled “items[0]”.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: link label scan stops at the first closing bracket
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
