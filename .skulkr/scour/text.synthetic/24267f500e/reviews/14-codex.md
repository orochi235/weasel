## Wrapped-away runs can prevent first-line cluster extraction
- where: packages/text/src/textClusters.ts:162 (clustersOf)
- scenario: Lay out two words in separate styled runs with wrapping enabled and a box just wide enough for the first word. If the second word uses an atlas face without outlines, extraction throws even though the returned line would contain only the first word and its face has outlines.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: outline preflight uses the hard break instead of the laid line's end
- confidence: sure

## Cluster extraction visits every document paint for each first-line cluster
- where: packages/text/src/textClusters.ts:197 (clustersOf)
- scenario: Extract clusters from a pasted rich-text paragraph with thousands of differently colored letters. Every cluster allocates a bucket for each distinct paint and scans them all again, producing quadratic allocation and iteration for one outline per letter. Even paints used exclusively on later lines add this cost to every first-line cluster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dense per-cluster buckets sized to all runs' paints
- confidence: sure

## Outline preloading can miss the serving variant while its atlas loads
- where: packages/text/src/textToPath.ts:77 (facesOf)
- scenario: Register a lazy regular atlas and lazy regular outlines for the same family, then await loadTextOutlines for bold text before the atlas has landed. The variant resolver selects and starts the regular atlas but reports the pending result as the requested bold variant. Both preload passes can finish before the atlas request, without asking for the regular outlines. Once the atlas lands, textToPath resolves to regular and throws outlines-loading despite the preload.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: pending same-family atlas resolution hides the selected variant from the preloader
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 3 findings, files read: 7 -->
