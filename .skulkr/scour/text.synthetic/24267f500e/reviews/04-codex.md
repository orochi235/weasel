## An unused face on a later line prevents first-line cluster extraction
- where: packages/text/src/textClusters.ts:103 (clustersOf)
- scenario: Give `textClusters` runs containing `"Title\n"` in a face with loaded outlines and `"Body"` in an atlas-only face. The whole call throws even though its only output would be the Title clusters and those outlines are ready. Text along a path consequently loses the title because of a face used only on a discarded line.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts, packages/text/src/glyphOutlines.ts
- size: function
- cause: all runs validated before selecting the first line
- confidence: sure

## RTL cluster slots can begin at a pen inside the cluster
- where: packages/text/src/textClusters.ts:125 (clustersOf)
- scenario: Lay out two Hebrew letters in RTL with an explicitly drawn niqqud mark on the logically first letter and negative tracking. For a face with zero mark advance, the mark is placed first within the second visual cluster, and closing-code-point tracking moves the following base letter's pen left. The slot starts at that second pen, so tracking from this cluster shortens the preceding letter's reported advance and shifts this cluster's outline origin. The slot should open at the pen of its first visual cell and assign its own tracking to its own advance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimum pen used instead of first visual pen
- confidence: sure

## Text-to-path silently drops a fallback glyph until its atlas tile is ready
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: With canvas fallback enabled, outline a string containing an em dash that is missing from a subset atlas. The atlas has loaded outlines, but the dynamic face serving the dash has none. Before the dash's deferred tile lands, the call succeeds and returns partial geometry. After the tile lands, the same call throws `no-outlines`. Missing outline geometry should be reported on both calls.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: missing-outline detection depends on a baked quad
- confidence: sure

## The by-paint entry point reports failures as coming from textToPath
- where: packages/text/src/textToPath.ts:129 (walkOutlines)
- scenario: Call `textToPathsByPaint` on text whose face has no registered outlines. Its typed error message starts with `textToPath:`, despite the error contract saying it names the function that was asked. The color and per-glyph fallback errors are also stamped with the wrong caller.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared walk hard-codes one entry point's name
- confidence: sure

## An attached direction mark can move a curved-label glyph to the wrong side of a word
- where: packages/text/src/visualGraphemes.ts:34 (visualGraphemes)
- scenario: Lay out `"א\u200eAB"` in an RTL curved label. Its joining pass groups the LRM with alef. The bidi engine orders the code points left to right as LRM, A, B, alef. Since the LRM claims ownership of the whole alef group before the visible alef is reached, the helper returns B, A, alef in right-to-left traversal order. The visible glyphs should arrive as alef, B, A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invisible control selects the position of a visible group
- confidence: sure

## Relative font weights are resolved differently on the canvas and in the edit overlay
- where: packages/text/src/textStyle.ts:286 (fontString)
- scenario: Edit a node with `fontWeight: "bolder"` in an overlay whose parent computes to weight 700. Layout resolves the node to 700 through `numericWeight`, but the overlay receives the literal CSS keyword and resolves it against its parent to 900. With both weights available, entering edit changes the displayed face.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw relative CSS weight bypasses the layout's weight resolution
- confidence: sure

## Cluster extraction allocates a bucket for every paint at every cluster
- where: packages/text/src/textClusters.ts:131 (clustersOf)
- scenario: Extract the first line of a pasted one-line rich-text node containing 10,000 independently colored glyphs. Every glyph belongs to one paint, but extraction allocates 100 million empty per-paint arrays across the call and scans all of them, which can stall the UI during a synchronous path-effect update.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dense paint buckets rebuilt for each slot
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 7 findings, files read: 7 -->
