## The Colors story omits semantic line tokens
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:285 (COLOR_TOKEN_GROUPS)
- scenario: Open Colors to compare the day and night values for --wzl-line, --wzl-line-subtle, or --wzl-line-strong. None has a row even though the story advertises every semantic and primitive color token. The separate Lines story shows only the active mode and gives no numeric values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete color token list
- confidence: sure

## HistoryList can leave the current row hidden after a same-length history replacement
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:52 (HistoryList)
- scenario: Switch between two documents with equally long histories and the same current index while keeping HistoryList mounted. If the first list was manually scrolled away from that index, or the second document's labels wrap differently, the new current row can be hidden. The reveal effect skips the replacement because it watches only the index and length.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete reveal dependencies
- confidence: sure

## BothModes replaces the selected theme's palette with Weasel mode defaults
- where: packages/ui/src/components/Icon/Icon.gallery.stories.tsx:106 (BothModes)
- scenario: Select a non-Weasel theme such as Platinum, then open BothModes to check glyph contrast. The mode-only attributes on the panels match the built-in Weasel mode rules, which declare their own surface and foreground tokens on the panels and override the selected palette inherited from the frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested mode scopes lack the selected theme
- confidence: sure

## Colors shows Weasel mode values when a different theme is selected
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:333 (ThemedSwatch)
- scenario: Pick a different theme in Forge and compare --wzl-accent-base in Colors. The built-in mode rules declare fixed Weasel accent values directly on the two swatch wrappers. The story rereads those values on theme changes and continues to show Weasel's accents instead of the selected theme's.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested mode scopes lack the selected theme
- confidence: sure

## Invalid data icons accumulate in a process-lifetime warning cache
- where: packages/ui/src/components/Icon/iconFromData.ts:24 (iconFromData)
- scenario: A developer keeps a live schema or icon field open while editing or loading generated values. Each different malformed input is serialized and retained as a Set key, including entire JSON objects. Unmounting the inspector leaves all keys in memory and there is no bound on their count or size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded deduplication of serialized input
- confidence: sure

## Missing icon refs accumulate in a process-lifetime warning cache
- where: packages/ui/src/components/Icon/placeholder.ts:12 (warnMissing)
- scenario: Preview a stream of definitions whose qualified names contain unique generated IDs without matching registry entries. Each newly seen ref is retained after its Icon unmounts. A long-lived development preview keeps growing the Set.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## Nested emphasis and strong break when their delimiters meet
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Render `**Very *important***`. The strong scan closes on the first two stars of the final run, so its body is `Very *important` and the last star is left outside. The expected result puts emphasized “important” inside the strong text and displays no stars. With `*Very **important***`, the emphasis scan instead closes at the first star of the inner opener.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: delimiter matching ignores nested marks and run boundaries
- confidence: sure

## An asterisk in a link URL can end surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:45 (unitEnd)
- scenario: Render `*See [the wildcard docs](https://example.com/files/*.txt) first*`. The star in the URL is accepted as the closing emphasis delimiter, so the recursive parse gets an incomplete link and renders the link syntax literally. The whole phrase should be emphasized with a working link inside it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emphasis treats the contents of links as delimiters
- confidence: sure

## Repeated unclosed keyboard tags make inline scanning quadratic
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:34 (kbdEnd)
- scenario: Paste a generated log or malformed markup containing thousands of literal `<kbd>` openers and no closing tag into an inline description. Each opener searches the entire remaining suffix for `</kbd>` even though all those searches return the same miss. Doubling the input roughly quadruples the search work and can stall rendering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unclosed tag lookahead is uncached
- confidence: sure

## The HistoryList story ignores live changes to its current control
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:25 (Default.render)
- scenario: Open Default in Forge and change the current control from 2 to 1. The renderer receives the new argument, but useState only uses it at mount, and the explicit current prop after the spread keeps the original state. The selected row and redo boundary should move to the controlled index.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story control copied into local state only on mount
- confidence: sure

## The font story identifies Win9x samples as Oswald and Inter
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:65 (FONT_FAMILIES)
- scenario: Choose Win9x and open Text. Its UI and body samples read the active font tokens, which now specify the MS Sans Serif stack, but their descriptions still identify the samples as Oswald and Inter and describe Weasel's weight choices.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hardcoded font descriptions for theme-dependent samples
- confidence: sure

## Square brackets in link labels leave the whole link as plain text
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:125 (InlineScan.link)
- scenario: Render `[About array[0]](guide.html)`. The label scan stops at the closing bracket for the index. Since the next character is another closing bracket, the link is rejected even though the outer label and destination are complete.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label scanning stops at the first closing bracket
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
