## Decoration clipping loses rule segments when tracking moves a slot left of earlier coverage
- where: packages/text/src/textClusters.ts:119 (ruleCutter)
- scenario: Lay out a wide glyph, a narrow glyph, then an underlined wide glyph with negative letter spacing. With successive pen positions 0, 8, -2 and a final edge at 8, the first slot covers [0, 8] and the third slot crosses the underline starting at -2. The cutter discards the entire third slot, losing the underline's [-2, 0] stretch, which no earlier slot crossed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a scalar high-water mark assumes all positions to its left have been covered
- confidence: sure

## A spaces-only label can throw despite the empty-path contract
- where: packages/text/src/textToPath.ts:130 (walkOutlines)
- scenario: Convert a single undecorated ASCII space in the default sans-serif family with no registered outlines. The run has length one, so validation throws no-outlines before discovering there are no glyph contours or rules to extract. The textToPath documentation expressly says spaces with no decoration rule return an empty path.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: outline availability checked before distinguishing text from ink
- confidence: sure

## The resolved style type permits writes to frozen defaults
- where: packages/text/src/textStyle.ts:230 (resolveTextStyle)
- scenario: A style editor resolves an optional authored style and assigns a new fontSize to the resulting ResolvedTextStyle. The same assignment succeeds for resolveTextStyle({}) and throws a TypeError for resolveTextStyle(undefined). The latter returns the frozen shared defaults through the mutable return type. The documented requirement to copy the result before editing is invisible to TypeScript.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: a mutable return type exposes a frozen singleton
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
