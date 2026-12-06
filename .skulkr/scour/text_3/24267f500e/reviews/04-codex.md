## The Markdown reader rescans a long delimiter run for every marker it consumes
- where: packages/text/src/runs.ts:316 (readRuns)
- scenario: Paste a long line of asterisks as a separator or from a log. The default reader counts the whole remaining line, consumes at most three asterisks, and counts the remaining line again. Even a line whose markers balance takes quadratic work and can stall paste. The reader can count a contiguous delimiter run once and consume markers against the remaining count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated delimiter suffix scan
- confidence: sure

## Markdown serialization drops flags that a custom grammar can spell together
- where: packages/text/src/runs.ts:256 (spelled)
- scenario: Use a grammar with only a `*` marker for bold plus italic and a `~` marker for underline. A run carrying all three flags serializes as `~text~`, although `*~text~*` parses with all three. The exact-match check fails and the singleton filter drops bold and italic before the fallback sees the desired style.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: representability limited to exact markers and singletons
- confidence: sure

## The Markdown fallback enumerates every count up to twice the largest repeat
- where: packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)
- scenario: Extend the default grammar with an unused underline marker on another delimiter with repeat 1,000,000,000. Serialize a bold run followed by an italic run. Their ordinary transition misreads and triggers the fallback, which attempts to construct a billion-character delimiter string and throws a RangeError on V8 after scanning the smaller counts. The requested transition can be encoded with three asterisks, and the unused underline marker needs no materialized spelling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exhaustive repeat enumeration and eager string allocation
- confidence: sure

## Two different bold weights make the Bold command turn bold on again
- where: packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)
- scenario: Select adjacent semibold and bold runs with explicit weights 600 and 700. Both render as bold, but their weights aggregate to MIXED and rangeWeight makes bold MIXED too. The text editor's toggle only turns bold off when this result is true, so clicking Bold rewrites the selection to weight 700 instead of taking bold off.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts, packages/text/src/runs/inheritedStyle.ts
- size: design
- cause: weight aggregation loses the shared bold classification
- confidence: sure

## A relative font size reads back as the unscaled node size
- where: packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle)
- scenario: Query a selected run with fontScale 0.5 and no absolute fontSize in a 24-unit node. The effective range reports fontSize 24, but resolveRuns renders it at 12. The effective reader copies the node size and the run scale as separate fields without computing the size that renders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effective size ignores the run multiplier
- confidence: sure

## Two unfilled runs report mixed fill under an unfilled node
- where: packages/text/src/runs/inheritedStyle.ts:28 (inheritedValue)
- scenario: Under a node with fill null, select a run that inherits fill and one with explicit fill null. Both render without fill. InheritedValue returns undefined for the first and null for the second, so styleAtRange reports MIXED and effectiveRangeStyle forwards it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: null inherited fill normalized to undefined
- confidence: sure

## An unmatched italic opener turns later balanced bold-italic spans into literal markup
- where: packages/text/src/runs.ts:274 (markdownToRuns)
- scenario: Parse `*intro ***bold italic***`. The leading single asterisk is unmatched, while the two triple markers form a balanced pair. At EOF italic is still on, so the parser first makes the closing triple marker literal, then the opening triple marker, and only then the single asterisk. The whole string becomes plain text instead of preserving the later styled span. With many later balanced triple-marker spans this also reparses the whole input twice per span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last toggle mistaken for the unmatched opener
- confidence: sure

## Files read

packages/text/src/runs.ts
packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts

<!-- done: 7 findings, files read: 6 -->
