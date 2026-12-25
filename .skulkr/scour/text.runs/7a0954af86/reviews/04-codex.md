## Unbold can replace the weight of the run that owns a split surrogate pair
- where: packages/text/src/runs/flagRange.ts:64 (unboldOverRange)
- scenario: An authored emoji has its high surrogate in a run at weight 300 and its low surrogate in a run at weight 500. ResolveRuns draws it at 300. Turning Bold off across the emoji first writes 300 over the whole pair and then snaps the second half's 500 patch outward and overwrites it. The emoji should retain its existing nonbold weight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each run patch independently snaps to the same full code point
- confidence: sure

## Different regular weights make the Bold indicator read mixed
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: Select adjacent runs at weights 300 and 400. With source runs provided, the range reports mixed weight and mixed bold although neither run renders bold. The Bold value should be false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed-weight branch only detects unanimous bold
- confidence: sure

## Range style reads both halves of a split surrogate even though only one half styles it
- where: packages/text/src/runs/rangeStyle.ts:142 (styleAtRange)
- scenario: Select an emoji whose high surrogate has underline true and whose low surrogate inherits the default. ResolveRuns moves the low surrogate into the underlined run, so the whole emoji draws underlined. Range style reports mixed underline because it counts the low surrogate as a separately styled span.
- evidence: read
- severity: low
- fix: packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: range inspection uses authored boundaries while rendering joins the pair
- confidence: sure

## Mixed language tags disable contextual casing within a run
- where: packages/text/src/runs/textTransform.ts:189 (transformRunTexts)
- scenario: Lowercase a Turkish run containing decomposed I followed by U+0307, next to an English run. The Turkish run falls back to casing individual code points and produces dotless ı plus the combining dot instead of plain i. The Turkish run produces the correct result when the English run is absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: contextual mapping only uses a locale shared by every run
- confidence: sure

## Synthetic Greek small caps can retain a decomposed accent that uppercase removes
- where: packages/text/src/runs/smallCaps.ts:86 (smallCapsText)
- scenario: Render Greek text containing alpha followed by U+0301 with synthetic small caps and lang el. The cluster uppercase is Α, but the code emits isolated uppercase Α and the unchanged combining accent, so canonically equivalent precomposed ά and decomposed ά render differently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cluster casing decides size while isolated casing determines output
- confidence: sure

## Superscript size reads mixed when the faces use the same script scale
- where: packages/text/src/runs/effectiveRangeStyle.ts:81 (inheritedSize)
- scenario: Select a 20-unit superscript node's two runs at weights 400 and 700 when neither face supplies script metrics. Both runs render at 20 × 0.583, but the reported size is MIXED because the weights differ even though the resolved scales agree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mixed face attributes stand in for mixed resolved metrics
- confidence: sure

## Turning Bold off repeatedly rebuilds the entire run array
- where: packages/text/src/runs/flagRange.ts:71 (unboldOverRange)
- scenario: Select all in a long imported rich-text document with thousands of short runs alternating font family or color, then turn Bold off. Each run in the selection causes a full-array copy, traversal and coalescing, even when the adjacent styling prevents merges. The synchronous edit performs quadratic work where a single pass over the runs could produce the same result.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts
- size: function
- cause: full-range rewrite invoked for every overlapping run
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
