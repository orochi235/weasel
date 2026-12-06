## Parsing a long delimiter streak takes quadratic time
- where: packages/text/src/runs.ts:315 (readRuns)
- scenario: Paste a long row of asterisks into a caller parsing text with the default grammar. Each three asterisks consumed triggers another scan of the entire remaining streak, so a 100,000-character divider takes roughly 1.7 billion comparisons. Each streak should be scanned once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated suffix scans within a delimiter streak
- confidence: sure

## Serialization drops styles that can be expressed by combining multi-flag markers
- where: packages/text/src/runs.ts:256 (spelled)
- scenario: Define a grammar where '*' toggles bold and italic and '~' toggles underline and strikethrough. Serializing one run with all four flags produces plain text, although the reader correctly decodes '*~text~*' with all four flags.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: only exact matches and single-flag markers survive the writer's upfront filtering
- confidence: sure

## Fallback serialization discards neutral delimiters that can preserve style transitions
- where: packages/text/src/runs/delimiterRuns.ts:88 (toggleSpellings)
- scenario: Map '*', '**', and '***' to italic, bold, and underline respectively, and '~' to an empty flag list. An italic 'a' followed by a bold 'b' loses styling because the writer cannot find the italic-to-bold transition. The parser reads '*a*~**b**' with both styles intact. The neutral '~' keeps the delimiters on either side from merging into an underline marker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: filtering out every zero-toggle delimiter streak
- confidence: sure

## A selection of different bold weights toggles bold on instead of off
- where: packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)
- scenario: Select adjacent spans at explicit weights 600 and 700 and press Cmd+B. Both spans already meet the renderer's bold threshold, but the range collapses their weights to MIXED and rangeWeight also returns MIXED for bold. The editor then applies bold again, replacing the chosen weights with 700. A selection whose weights are all bold should toggle off.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts
- size: design
- cause: collapsing numeric weights before checking whether all runs meet the bold threshold
- confidence: sure

## An explicit no-fill run and inherited no-fill report mixed paint
- where: packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)
- scenario: Select two spans in an outline-only node with no node fill. One span inherits fill and the other sets fill: null. Both render without fill, but the range compares undefined against null and the editor reports mixed fill.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited no-fill and explicit no-fill use different comparison values
- confidence: sure

## Rejoining a surrogate pair across an empty mapped run shifts source offsets
- where: packages/text/src/runs/codePointCuts.ts:46 (rejoinSplitPairs)
- scenario: Pass layoutRuns a high surrogate in one resolved run, an empty resolved run with srcMap { length: 1, starts: [], ends: [] }, and a low surrogate followed by 'x' in a third run. The emoji joins, but its reported source span ends at offset 2, before the low surrogate at offset 2. It should reach offset 3 so a caret at the emoji's end does not land before its low surrogate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: skipping intervening runs by display length while moving only one source unit
- confidence: sure

## An unused long marker can stall fallback serialization of short text
- where: packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)
- scenario: Define '*', '**', and '***' as italic, bold, and underline and add a 100,000-asterisk marker for overline. Serialize an italic 'a' followed by a bold 'b'. The transition invokes fallback, which reads all streak lengths up to 200,000, repeatedly consuming them in groups of three. A two-character serialization can spend billions of iterations on the unused marker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spelling enumeration scales with numeric repeat values and reparses every prefix
- confidence: sure

## Files read

packages/text/src/runs.ts
packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts

<!-- done: 7 findings, files read: 6 -->
