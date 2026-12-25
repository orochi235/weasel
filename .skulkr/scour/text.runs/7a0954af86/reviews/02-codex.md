## A range of regular weights reports mixed bold
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: Select adjacent runs at weights 300 and 400. Even with the underlying runs supplied, the result reports bold as MIXED. Both runs render regular, so bold should be false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed-weight classification checks only whether all runs are bold
- confidence: sure

## Mixed bold flags can report mixed weight when every run renders at 700
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: On a weight-400 node, select a run with bold: true and a run with fontWeight: 700. The rendered-weight comparison can resolve this when styleAtRange receives the node, but styleAtRange without the optional node reports MIXED and rangeWeight keeps that result even when supplied the underlying runs. Both render at 700.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the mixed branch only checks the bold threshold
- confidence: sure

## Removing bold can overwrite the style of the high half of a split surrogate
- where: packages/text/src/runs/flagRange.ts:70 (unboldOverRange)
- scenario: A bold emoji is split across runs, with its high surrogate in a run at weight 850 and its low surrogate in a run at weight 300 on a bold node. Unbolding the emoji patches both units to 400 in the first iteration, then snaps the low half's patch back over both and replaces that with 300. Layout uses the leading run's style, so the second half should not choose the resulting weight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independently widened edits overlap at a split surrogate
- confidence: sure

## Range style reports the invisible half of a split emoji
- where: packages/text/src/runs/rangeStyle.ts:141 (styleAtRange)
- scenario: Select an emoji authored as two runs with the high surrogate underlined and the low surrogate plain. Resolution moves the low surrogate into the first run and underlines the entire emoji. The style reader visits both original runs and reports MIXED underline, although the selected character renders entirely underlined.
- evidence: read
- severity: low
- fix: packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: range readers inspect authored units while layout rejoins surrogate pairs
- confidence: sure

## Synthetic small caps retain an accent Greek uppercase removes
- where: packages/text/src/runs/smallCaps.ts:86 (smallCapsText)
- scenario: Draw decomposed Greek ά (alpha plus U+0301) under lang el using a face with no smcp. The cluster is recognized as needing uppercase conversion, but converting the combining accent separately retains it, drawing accented Α. Composed ά maps to unaccented Α, as does uppercasing the decomposed cluster as a whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cluster casing determines size but per-code-point casing determines output
- confidence: sure

## Adding an unrelated language tag changes Greek final sigma
- where: packages/text/src/runs/textTransform.ts:189 (transformRunTexts)
- scenario: Lowercase a Greek run containing ΟΣ with lang el. It draws ος on its own. Append a separate English run containing a space and the word Paris, with lang en, and the same Greek run becomes οσ even though the sigma still ends its word.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed locales disable contextual casing for explicitly tagged runs
- confidence: sure

## Capitalize skips titlecase forms of uppercase digraphs
- where: packages/text/src/runs/textTransform.ts:223 (transformRunTexts)
- scenario: Capitalize a word beginning with uppercase U+01C4 Ǆ. The titlecase table supplies U+01C5 ǅ, but the uppercase-equality guard skips the table and leaves Ǆ.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uppercase equality is used to rule out a titlecase change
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

<!-- done: 7 findings, files read: 10 -->
