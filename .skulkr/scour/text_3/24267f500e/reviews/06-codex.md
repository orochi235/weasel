## Markdown parsing rescans long delimiter runs quadratically
- where: packages/text/src/runs.ts:315 (readRuns)
- scenario: Paste a separator made of 100,002 asterisks. The default grammar consumes three stars at a time, but each iteration counts the whole remaining suffix before doing so. This takes about 1.7 billion character comparisons even though the parser can determine the delimiter-run end in one scan.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated suffix scan within one delimiter run
- confidence: sure

## Repairing unmatched Markdown markers repeatedly parses the whole input
- where: packages/text/src/runs.ts:275 (markdownToRuns)
- scenario: Parse `*start ` followed by an even number of repetitions of `***word `. Italic is left on. Literalizing the last combined marker changes the unmatched flag to bold, whose last toggle was at the previous combined marker. Each repair alternates the unmatched flag and moves back one marker. The parser makes a full pass for each repair, so copied delimiter-heavy text can stall the caller.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full input replay for each unmatched marker
- confidence: sure

## Markdown export drops custom-grammar flag combinations that can be written exactly
- where: packages/text/src/runs.ts:243 (runsToMarkdown)
- scenario: Define `~` to toggle bold and italic and `_` to toggle italic. Export a bold-only run. The writer emits plain text because there is no bold singleton. `~_word_~` reads back as bold-only and preserves the requested styling.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: testing individual markers instead of their combined toggles
- confidence: sure

## Fallback Markdown spelling drops styles when a neutral delimiter could separate markers
- where: packages/text/src/runs/delimiterRuns.ts:88 (toggleSpellings)
- scenario: Use `*` for italic, `**` for bold, `***` for underline, and `_` with an empty flag list. Export italic "a" followed by bold "b". The natural boundary fuses to underline and the fallback drops a style because no contiguous star run toggles just italic and bold. The accepted grammar can write `*a*_**b**` exactly, but the fallback discards the neutral separator.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discarding neutral delimiter runs during spelling search
- confidence: sure

## Mixed font weights make the Bold control indeterminate even when every run is bold
- where: packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)
- scenario: Select text spanning runs with explicit weights 600 and 700. Both weights meet the renderer's bold threshold. The effective selection reports `bold: MIXED` because its numeric weights differ, even though Bold should read as on throughout the selection.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts, packages/text/src/runs/inheritedStyle.ts
- size: design
- cause: deriving bold consensus from summarized numeric weights
- confidence: sure

## Inherited fill and explicit no-fill read as mixed on an unfilled node
- where: packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)
- scenario: Select two runs on an outline-only text node with no fill, one inheriting the node paint and one explicitly using `fill: null`. Both render without fill, but the inherited value is returned as `undefined` and the explicit one as `null`, so `styleAtRange` with the node reports a mixed fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited no-fill compared before paint normalization
- confidence: sure

## Turning Bold off can overwrite a run's existing regular weight
- where: packages/text/src/runs/flagRange.ts:83 (setFlagOverRange)
- scenario: On a default-weight node, select a run at weight 500 together with a run at weight 700 and set Bold off. The `{ bold: false }` patch deletes `fontWeight` on both runs, changing the already non-bold 500 run to 400. The 500 run should keep its existing weight when only Bold is turned off.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniform bold patch clears every numeric weight
- confidence: sure

## Markdown export can split a rendered emoji into two replacement characters
- where: packages/text/src/runs.ts:242 (runsToMarkdown)
- scenario: Export runs `[{ text: '\uD83D', bold: true }, { text: '\uDE00' }]`. Layout joins them into a bold 😀 using the high surrogate's style. The writer inserts its closing bold marker between the two surrogates. Encoding that Markdown as UTF-8 replaces each isolated surrogate with U+FFFD, corrupting the text on export.
- evidence: read
- severity: low
- fix:
- size: line
- cause: writing markers before rejoining split surrogate pairs
- confidence: sure

## One long custom marker can stall fallback Markdown export even when unused
- where: packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)
- scenario: Add a custom marker with delimiter `~` and repeat 100,000,000 to a grammar with `*` for italic, `**` for bold, and `***` for underline. Export italic "a" followed by bold "b". The adjacent transition invokes fallback, which tries 200 million tilde counts even though no requested run uses that marker. A tiny document can stall based solely on an accepted grammar option.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enumerating every count up to twice the longest repeat
- confidence: sure

## Effective range style drops inherited screen-pixel units
- where: packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle)
- scenario: Compare a selection inheriting node `fontSize: { px: 20 }` and `letterSpacing: { px: 2 }` with one explicitly setting those same values on a run. The inherited selection reports world-unit numbers 20 and 2 because node resolution uses scale 1. The run selection reports the pixel objects. At view scale 2 the two selections still render identically, but copying the inherited selection's reported styling back into a run produces twice the screen size and spacing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resolving inherited lengths at unit scale while retaining authored run lengths
- confidence: sure

## Files read

packages/text/src/runs.ts
packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts

<!-- done: 10 findings, files read: 6 -->
