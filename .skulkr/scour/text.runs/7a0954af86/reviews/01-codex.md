## Range inspection reports styling from the discarded half of an emoji
- where: packages/text/src/runs/rangeStyle.ts:142 (styleAtRange)
- scenario: Author a two-unit emoji across two runs, with bold on the high surrogate and regular on the low surrogate. Selecting the emoji reads mixed bold even though layout draws the whole emoji in the high surrogate's bold style. Selecting just the low unit gives the same result because the range is widened.
- evidence: read
- severity: low
- fix: packages/text/src/runs/codePointCuts.ts, packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: range reads widen endpoints but inspect unjoined runs
- confidence: sure

## Different regular weights show an indeterminate Bold state
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: Select two runs with explicit weights 300 and 400. With the source range supplied, the weight is correctly mixed but Bold also reads mixed, although both runs render nonbold.
- evidence: read
- severity: medium
- size: function
- cause: run scan recognizes unanimous bold but not unanimous regular
- confidence: sure

## Clearing an explicit weight can leave the Bold preset armed
- where: packages/text/src/runs/rangeStyle.ts:198 (supersededKey)
- scenario: A run authored with both fontWeight: 400 and bold: true renders at 400. The helper's documented either-key supersession drops bold when setting a numeric weight, but applying just { fontWeight: undefined } clears only the weight and revives the shadowed bold preset, rendering at 700 instead of inheriting weight.
- evidence: read
- severity: low
- size: line
- cause: supersession checks value presence for weight and key presence for bold
- confidence: likely

## Adding a different-language run breaks contextual casing within an existing run
- where: packages/text/src/runs/textTransform.ts:189 (transformRunTexts)
- scenario: Lowercase a Greek run containing ΟΣ with lang: 'el'. Alone it draws ος. Append a space and an English run tagged 'en', and the same Greek run draws οσ. The final sigma should remain final. A Turkish run containing I followed by U+0307 likewise retains the dot when another locale is present.
- evidence: read
- severity: medium
- size: function
- cause: mixed locales force isolated code-point mapping for every explicitly tagged run
- confidence: sure

## Lithuanian synthetic small caps retain a dot that uppercasing removes
- where: packages/text/src/runs/smallCaps.ts:86 (smallCapsText)
- scenario: Render Lithuanian decomposed i + U+0307 + U+0301 with synthetic small caps. The whole grapheme uppercases to I + U+0301, but the result emits I + U+0307 + U+0301 and has no deletion map for the dot.
- evidence: read
- severity: low
- fix: packages/text/src/runs/textTransform.ts
- size: function
- cause: contextual uppercase is used to detect shrinking but isolated uppercase supplies output
- confidence: sure

## A redundant scale of one makes a uniform font size read mixed
- where: packages/text/src/runs/effectiveRangeStyle.ts:74 (inheritedSize)
- scenario: At node size 20 with no script, select one run with fontScale: 1 and one with no scale. Both inherit and render at 20. styleAtRange reports mixed fontScale and no authored fontSize, so the effective size reads MIXED despite the uniform rendered size.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts, packages/text/src/runs/inheritedStyle.ts
- size: function
- cause: effective size is derived from aggregated primitives before resolving size per run
- confidence: sure

## Removing Bold across a split emoji can overwrite the high run's regular weight
- where: packages/text/src/runs/flagRange.ts:71 (unboldOverRange)
- scenario: Under a bold node, author an emoji split across runs with explicit weights 300 on the high half and 500 on the low half. It draws at 300. Removing Bold over the entire emoji applies the 300-preserving patch over both halves, then the 500-preserving patch over both halves, leaving the emoji at 500 instead of preserving its regular weight.
- evidence: read
- severity: low
- fix: packages/text/src/runs/codePointCuts.ts
- size: function
- cause: each raw run intersection independently expands over the same surrogate pair
- confidence: sure

## Removing Bold repeatedly scans and clones the entire rich-text document
- where: packages/text/src/runs/flagRange.ts:71 (unboldOverRange)
- scenario: Select all in a pasted rich document with thousands of alternating style spans and turn Bold off. Every selected span calls applyStyleToRange again on the full run list, building and coalescing fresh arrays each time. A single edit does quadratic synchronous work and allocation while the per-span weight decisions can be applied in one pass.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts
- size: function
- cause: full-document patch and normalization inside the selected-run loop
- confidence: sure

## Small-caps resolution ignores the shaper used for layout
- where: packages/text/src/runs/resolveRuns.ts:248 (resolveRunsInto)
- scenario: Use a face with smcp and pass a capable shaper through LayoutRunsOptions.shaper without registering it globally. resolveRuns synthesizes smaller uppercase glyphs, so layout never receives the original lowercase text with smcp enabled. Conversely, a capable registered shaper can make resolution skip synthesis even when the explicit layout shaper cannot apply smcp.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/smallCaps.ts, packages/text/src/layout/layoutOpts.ts, packages/text/src/layout/layoutRuns.ts
- size: design
- cause: capability check uses the global shaper while layout can override it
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

<!-- done: 9 findings, files read: 10 -->
