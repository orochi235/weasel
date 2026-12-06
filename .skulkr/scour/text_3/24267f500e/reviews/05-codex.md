## Markdown parsing rescans long delimiter runs quadratically
- where: packages/text/src/runs.ts:314 (readRuns)
- scenario: Paste a long Markdown separator or generated block consisting of repeated asterisks. After counting the entire suffix of the delimiter run, the reader consumes at most three characters and counts the suffix again, blocking the caller for quadratic work instead of scanning the delimiter run once.
- evidence: read
- severity: medium
- size: function
- cause: delimiter count recomputed after each marker
- confidence: sure

## Markdown export drops flags expressible through combined markers
- where: packages/text/src/runs.ts:256 (spelled)
- scenario: Use distinct delimiters for bold+italic and italic+underline, then serialize a bold+underline run. Writing both markers at each boundary cancels italic and round-trips bold+underline, but the prefilter removes both flags before the spelling search can find that representation.
- evidence: read
- severity: medium
- size: function
- cause: representability inferred from exact and singleton markers
- confidence: sure

## Markdown fitting discards styles that can be reached and closed through neighboring runs
- where: packages/text/src/runs/delimiterRuns.ts:150 (fittedMarkdown)
- scenario: Give a grammar with one, two, and three asterisks toggling bold, italic, and underline respectively. For runs styled bold, bold+italic, then italic, `*a**b*c**` reads back perfectly. The fitter discards the middle bold+italic state because that combination cannot be toggled in a single delimiter string, even though the following run provides a legal way out.
- evidence: read
- severity: medium
- size: function
- cause: terminal closure required at intermediate states
- confidence: sure

## Markdown fitting omits neutral markers that can separate incompatible delimiter runs
- where: packages/text/src/runs/delimiterRuns.ts:88 (toggleSpellings)
- scenario: Give a grammar where one, two, and three asterisks toggle bold, italic, and underline respectively, and a tilde toggles no flags. A bold+italic run can round-trip as `*~**text*~**`, but the search excludes the neutral tilde and drops a flag.
- evidence: read
- severity: low
- size: function
- cause: neutral delimiter runs excluded from spelling search
- confidence: sure

## Markdown fitting can throw because of an unused long marker
- where: packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)
- scenario: Add a billion-tildes underline marker to the one-, two-, and three-asterisk grammar for bold, italic, and underline. Export adjacent bold and italic runs, which trigger fitting because their transition fuses into the three-asterisk marker. The fallback loops through a billion tilde counts and then attempts to allocate a billion-character spelling for a marker the input never uses.
- evidence: read
- severity: low
- size: function
- cause: eager enumeration and materialization up to the longest repeat
- confidence: sure

## Outline-only ranges can report mixed fill despite rendering uniformly unfilled
- where: packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)
- scenario: Select both runs of an outline-only node, where one run inherits the absent fill and the other explicitly sets `fill: null`. Both render without fill, but inheritedValue supplies undefined for the first and null for the second, so styleAtRange with node context and effectiveRangeStyle leave the fill marked mixed.
- evidence: read
- severity: medium
- size: line
- cause: inherited no-fill uses a different sentinel from explicit no-fill
- confidence: sure

## Different weights within the bold bucket report the Bold toggle as mixed
- where: packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)
- scenario: Select adjacent runs with explicit weights 600 and 700. Both qualify as bold, but styleAtRange collapses the weights to MIXED and rangeWeight returns MIXED for both weight and bold. The selection should show a mixed numeric weight and a checked Bold toggle.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts
- size: design
- cause: per-run bold classification lost when numeric weights are aggregated
- confidence: sure

## Markdown fitting stops before reaching valid spellings in a five-flag grammar
- where: packages/text/src/runs/delimiterRuns.ts:95 (toggleSpellings)
- scenario: Assign one through five asterisks to bold, italic, underline, strikethrough, and overline respectively, and a tilde to overline. To write the first four flags together, any spelling needs at least four separate asterisk runs because each such run can toggle at most one of those four flags. Six stars, tilde, two stars, tilde, three stars, tilde, four stars works, but the six-run search cap excludes this seven-run spelling and export drops styling.
- evidence: read
- severity: low
- size: function
- cause: fixed depth cap on a finite-state search
- confidence: sure

## Layout leaves mapped surrogate halves split when the low half spans multiple source units
- where: packages/text/src/runs/codePointCuts.ts:49 (rejoinSplitPairs)
- scenario: A caller of layoutRuns supplies two resolved runs with drawn text `'\ud83d'` and `'\ude00'`, where the second run's source map has length 2, starts [0], and ends [2] because a following source unit had no drawn output. The visible text is one emoji, but the guard leaves the runs split, so layout measures each lone surrogate instead of one code point covering the combined source span.
- evidence: read
- severity: low
- size: function
- cause: assumes a moved UTF-16 unit always maps to one source unit
- confidence: sure

## Files read

packages/text/src/runs.ts
packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts

<!-- done: 9 findings, files read: 6 -->
