## A pending lazy atlas can make loaded glyph outlines disappear
- where: packages/text/src/textToPath.ts:131 (walkOutlines)
- scenario: Use fallback policy 'none' and register a family with a lazy atlas and outlines for the same regular variant. Await loadTextOutlines, then convert 'Hello' while the atlas fetch is still pending. The outline check passes because the outlines are ready, but variant resolution keeps the pending atlas ahead of the outline tier. Layout produces blank cells, so conversion succeeds with an empty path until the atlas lands. The call should provide the loaded geometry or signal that extraction must wait.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts, packages/text/src/textToPath.test.ts
- size: design
- cause: readiness checks the outline bytes while layout waits on the atlas
- confidence: sure

## A backward pen movement can drop an underline outside earlier slots
- where: packages/text/src/textClusters.ts:119 (ruleCutter)
- scenario: Lay out three glyphs with successive steps 8, -12, and 10 from line x=0. Use tight tracking on the middle run and underline only the last run. The slot intervals are [0,8], [8,-4], and [-4,6]. The last glyph's rule extends from -4 to 6, but the first slot gets only [0,6] and the scalar frontier rejects the whole last slot. The [-4,0] part should survive in the last slot because no earlier slot covered it.
- evidence: read
- severity: low
- fix: packages/text/src/textClusters.test.ts
- size: design
- cause: maximum right edge treated as continuous coverage
- confidence: sure

## Each cluster allocates and scans buckets for every paint on the node
- where: packages/text/src/textClusters.ts:197 (clustersOf)
- scenario: Outline a long rich-text line with a different fill on each letter. Each one-letter slot initializes and visits all the node's paint buckets, making extraction quadratic even though each slot has just one outline. Paints on dropped lines also inflate the cost of every returned slot.
- evidence: read
- severity: medium
- fix: packages/text/src/textClusters.test.ts
- size: function
- cause: dense global paint buckets rebuilt per slot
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
