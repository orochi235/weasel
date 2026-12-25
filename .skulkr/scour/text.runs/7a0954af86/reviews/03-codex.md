## Equal superscript and subscript sizes read as mixed
- where: packages/text/src/runs/effectiveRangeStyle.ts:75 (inheritedSize)
- scenario: Select superscript and subscript runs that inherit the same 20-unit node size and use a face with fallback script metrics. Both render at 11.66 units. The size readout returns MIXED because the script values differ, even though only the baseline shifts differ.
- evidence: read
- severity: low
- fix: packages/text/src/runs/rangeStyle.ts
- size: function
- cause: shared rendered size discarded for uniformly absent overrides
- confidence: sure

## Range styling reports a split emoji as having two styles even though layout draws one
- where: packages/text/src/runs/rangeStyle.ts:143 (styleAtRange)
- scenario: Supply an emoji with its high surrogate in a bold run and its low surrogate in a plain run. Reading the emoji's selection returns mixed bold. resolveRuns rejoins the emoji and draws it entirely in the bold run's style, so the selection should read bold.
- evidence: read
- severity: low
- fix: packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: selection readers inspect authored halves after snapping
- confidence: sure

## Unbolding a split emoji can replace its explicit light weight
- where: packages/text/src/runs/flagRange.ts:65 (unboldOverRange)
- scenario: On a bold node, select an emoji whose high surrogate is in a weight-300 run and whose low surrogate is in an inherited-weight run. The first patch snaps to both units and preserves 300. The second patch also snaps to both units and replaces 300 with 400. Layout originally draws the whole emoji at 300, and turning bold off should preserve that weight.
- evidence: read
- severity: low
- fix: packages/text/src/runs/codePointCuts.ts
- size: function
- cause: per-authored-run patches overlap after surrogate snapping
- confidence: sure

## A language override elsewhere in a paragraph changes Greek final sigma
- where: packages/text/src/runs/textTransform.ts:189 (transformRunTexts)
- scenario: Lowercase a Greek run containing ΟΣ with lang el, followed by an English run with lang en. With mixed locales, shared is undefined and the Greek run lowercases each character alone, producing οσ. With Greek alone it produces ος. The English run should have no effect on the final sigma of the Greek word.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/textTransform.ts
- size: function
- cause: mixed languages disable contextual mapping for explicitly tagged runs
- confidence: sure

## Capitalize skips uppercase digraphs that have distinct titlecase forms
- where: packages/text/src/runs/textTransform.ts:223 (transformRunTexts)
- scenario: Capitalize Ǆungla. The titlecase table maps Ǆ to ǅ, but the uppercase-change guard skips the lookup because Ǆ is already uppercase. The output stays Ǆungla instead of ǅungla.
- evidence: read
- severity: low
- fix: packages/text/src/runs/textTransform.ts
- size: line
- cause: uppercase comparison guards titlecase mapping
- confidence: sure

## Synthetic small caps retains a combining dot that Lithuanian uppercasing drops
- where: packages/text/src/runs/smallCaps.ts:86 (smallCapsText)
- scenario: On a face that needs synthetic small caps, render Lithuanian lowercase i followed by U+0307 and U+0301. The code detects a changed grapheme using locale-aware uppercase, then maps each code point separately and retains U+0307. Lithuanian uppercasing of the grapheme drops the dot and retains the acute.
- evidence: read
- severity: low
- fix: packages/text/src/runs/textTransform.ts
- size: function
- cause: grapheme case mapping discarded during source-map construction
- confidence: sure

## Selecting two regular weights reports mixed bold
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: Select a weight-400 run and a weight-500 run and pass the selected runs to effectiveRangeStyle. Both weights are below the bold threshold. The result correctly reports a mixed weight but also reports mixed bold, even though bold is off for the entire selection.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: range scan distinguishes all-bold from everything else
- confidence: sure

## Untagged casing changes with the runtime locale
- where: packages/text/src/runs/textTransform.ts:197 (transformRunTexts)
- scenario: Uppercase an untagged run containing i in a runtime whose default locale is Turkish. The locale-aware mapping with undefined can produce İ, while the same node produces I under an English default. The function documents locale-independent mapping for untagged runs.
- evidence: read
- severity: low
- fix: packages/text/src/runs/smallCaps.ts
- size: function
- cause: undefined locale selects the runtime default
- confidence: sure

## Files read

packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts
packages/text/src/runs/markdownReader.ts
packages/text/src/runs/rangeStyle.ts
packages/text/src/runs/resolveRuns.ts
packages/text/src/runs/smallCaps.ts
packages/text/src/runs/textTransform.ts

<!-- done: 8 findings, files read: 10 -->
