## Tight tracking clips decoration rules when a cluster steps backward
- where: packages/text/src/textClusters.ts:141 (clustersOf)
- scenario: With three same-style underlined glyphs, choose tracking so their successive steps are 10, -5 and 10 units. The line rule spans 0 to 15, and the cluster slots go 0 → 10 → 5 → 15. The intersection loop drops the backwards slot and emits the interval 5 to 10 twice. A translucent underline darkens there when the clusters are laid out along a straight path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: decoration clipping assumes disjoint forward slots
- confidence: sure

## Splitting decoration rules into clusters takes quadratic time for mixed styling
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: Lay a long single-line label along a path with successive underlined words alternating between two fills. The decoration builder emits one rule per painted stretch, and every cluster scans every rule even when only one crosses its slot. With thousands of decorated stretches this can stall a path edit. The work should scale with the slots and rules that intersect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: full rule scan per cluster
- confidence: sure

## Outline preparation skips a substitute font while it is loading
- where: packages/text/src/textToPath.ts:78 (facesOf)
- scenario: Set the substitution policy's default to a registered outline-only family whose async parser is still pending, then call loadTextOutlines for text requesting a missing family. Both passes ask for the missing family because pending substitution reports the requested name. The promise resolves before the substitute outlines arrive, leaving textToPath to fail until the pending parser finishes. Preparation should await the substitute that will serve the text.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: pending font resolution hides the substitute face
- confidence: sure

## Outline conversion silently drops a fallback glyph before its bake lands
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: Extract a label containing a curly quote using an outlinable atlas face whose charset omitted that quote, with browser canvas fallback enabled for a requested family lacking its own outlines. If the synchronous bake budget is exhausted, the quote has a canvas record but no quad. The per-glyph outline check returns null and conversion succeeds with partial geometry. After the exact same glyph bakes, conversion throws no-outlines. Both calls should reject unsupported ink.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: line
- cause: missing-outline check depends on atlas bake completion
- confidence: sure

## Canvas shorthand leaves relative font weights to CSS
- where: packages/text/src/textStyle.ts:286 (fontString)
- scenario: Measure text with the documented ctx.font = fontString(style) setup using fontWeight 'bolder' on a canvas inheriting weight 100. CSS resolves the relative weight to 400, while resolveRunFace resolves the same style to 700. The two paths can use different faces and break a line at different positions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw CSS weight bypasses run weight normalization
- confidence: sure

## The letter-spacing contract describes glyphs instead of grapheme clusters
- where: packages/text/src/textStyle.ts:90 (TextStyle.letterSpacing)
- scenario: Set letterSpacing to 4 on a face that draws the base and combining acute in decomposed 'e\u0301' as separate glyphs. A client allocating space from the documented per-glyph rule budgets 8 extra units. Both layout and canvas measurement add 4, once after the whole cluster.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale tracking documentation
- confidence: sure

## A direction mark can suppress mirroring of the bracket it follows
- where: packages/text/src/visualGraphemes.ts:39 (visualGraphemes)
- scenario: In an RTL label containing Hebrew alef, a closing parenthesis and U+200E LEFT-TO-RIGHT MARK, joiningRuns gives the parenthesis and mark to visualGraphemes in one string. Bidi assigns the parenthesis level 1 and the mark level 2, then visits the mark first in left-to-right display order. The helper uses the mark's even level and returns the parenthesis unchanged. Mirroring should use the level of the parenthesis itself.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mirroring uses the first visual code point's level
- confidence: sure

## Each cluster allocates a bucket for every paint in the text
- where: packages/text/src/textClusters.ts:131 (clustersOf)
- scenario: Convert a long multicolor label, such as imported text with a different gradient sample per letter, into path items. For N distinct paints and N clusters, the function allocates and traverses N² buckets even though each cluster contributes to just one. Paints on later lines inflate the cost too. Each cluster needs buckets only for paints that contribute to it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dense per-cluster buckets indexed by all run paints
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 8 findings, files read: 7 -->
