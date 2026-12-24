## Outline preloading misses faces selected for individual glyphs
- where: packages/text/src/textToPath.ts:226 (loadTextOutlines)
- scenario: A Latin face has loaded outlines, while a CJK character in the same run is supplied by a registered fallback atlas whose outlines are still idle. Awaiting loadTextOutlines only loads the run's requested and variant-resolved faces, so the immediately following textToPath can still throw outlines-loading when it reaches the CJK glyph.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: preload enumerates run variants instead of placed glyph faces
- confidence: sure

## Backtracking can drop a decoration segment that no cluster received
- where: packages/text/src/textClusters.ts:119 (ruleCutter)
- scenario: Use mixed-size runs with tight negative letter spacing so three cluster pens land at 0, 10 and -10, with the last cluster advancing to 20. Underline only the last run. The first slot receives the portion from 0 to 10, the second slot runs backward, and the last slot receives 10 to 20. The visible rule from -10 to 0 lies in the last slot and was never handed out, but is clipped away.
- evidence: read
- severity: low
- fix: packages/text/src/textClusters.ts
- size: function
- cause: a single high-water mark assumes prior slots cover everything to its left
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 2 findings, files read: 7 -->
