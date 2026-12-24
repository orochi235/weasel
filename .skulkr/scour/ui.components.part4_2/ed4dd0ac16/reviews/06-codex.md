## Returning the story control to its previous value resurrects a discarded row pick
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)
- scenario: Start at Fill (2), click Move (3), set the current control to 1, then set it to 2 again → Move becomes selected again even though the latest control specifies Fill.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: old pick retained across control changes
- confidence: sure

## The current history row can move out of view without triggering a reveal
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)
- scenario: In a capped history with stable IDs and selection, update labels so rows above the selected row grow by two lines and rows below shrink by two lines → the selected row can move past the bottom edge while the scrolling box and ItemList wrapper retain their sizes. The observer watches the wrapper, so the selected row stays hidden.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: observes aggregate size instead of row sizes
- confidence: sure

## A wildcard at the end of a directory glob closes emphasis early
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:242 (closesAt)
- scenario: Render `*Copy src/* to backup*` → emphasis ends at the wildcard after the slash because the next character is a space. The wildcard disappears and the intended closing star remains literal. The full instruction should be emphasized with the wildcard intact.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: closer accepts a directory wildcard before whitespace
- confidence: sure

## Strong text at the end of emphasis consumes the outer closing star
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:121 (unitEnd)
- scenario: Render `*Use **this***` → the inner strong scan takes the last two stars and includes the third in its body, so the enclosing emphasis finds no close. The text should be emphasized throughout, with “this” also strong and all delimiters removed.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: inner strong scan takes the enclosing delimiter
- confidence: sure

## The forced-mode swatches can read their labels before the theme is applied
- where: packages/ui/src/components/Foundations/colors.story.tsx:24 (ThemedSwatch)
- scenario: Open Colors under a runtime theme whose stylesheet is first applied at mount → the swatch samples its computed style in a child layout effect before the enclosing ThemeProvider applies the theme. The chip updates with CSS, but the label retains the earlier value because the edit observer starts in a passive effect after those theme writes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/themeEdits.story.ts
- size: function
- cause: initial sample precedes theme application and observation
- confidence: likely

## Proof grids force horizontal overflow on narrow screens
- where: packages/ui/src/components/Icon/Icon.gallery.stories.module.css:3 (.sheet)
- scenario: Open AtProofSize in a 320px viewport with the workshop's padded story area → the 280px minimum track plus 48px sheet padding already needs 328px before the workshop inset, so the sheet overflows even with a single figure per row. A 240px glyph can fit in that viewport.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fixed minimum track exceeds available content width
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

<!-- done: 6 findings, files read: 28 -->
