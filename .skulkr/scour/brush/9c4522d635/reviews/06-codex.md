## Brushes with a nested size option keep separate sizes
- where: packages/brush/src/brushSize.ts:39 (shareBrushSize)
- scenario: Give two brushes a `size.option` of `tip.size`, the dotted path supported by routing and exercised by its brush step test. The helper returns `{ 'tip.size': 'brushSizePx' }`, but `toolOptionSlot` only checks the share entry for `tip`. Changing one brush's size leaves the other unchanged. The top-level schema lookup also misses the nested leaf, so a nested world-unit size bypasses the screen-pixel validation.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptions.ts
- size: design
- cause: Flat leaf lookup and top-level-only share resolution
- confidence: sure

## Custom brush-share keys accumulate for the life of the module
- where: packages/brush/src/brushSize.ts:45 (shareBrushSize)
- scenario: An editor uses the documented custom-key argument to share a world-unit size between brushes within each opened document, using a distinct key per document. After closing a document and dropping its tool definitions, the module still holds the key and frozen share in its map. Opening and closing more documents grows the cache with every distinct key. Cache retention should be bounded or tied to live callers.
- evidence: read
- severity: low
- size: design
- cause: Unbounded module-level cache keyed by caller strings
- confidence: sure

## Files read

packages/brush/src/brushSize.ts
packages/brush/src/index.ts

<!-- done: 2 findings, files read: 2 -->
