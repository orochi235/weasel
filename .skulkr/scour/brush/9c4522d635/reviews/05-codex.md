## Nested brush sizes stay private when sharing is enabled
- where: packages/brush/src/brushSize.ts:45 (shareBrushSize)
- scenario: Use the nested brush in routing's toolOptions.test.ts, whose size option is `tip.size`, and pass the returned share to the tool. The helper returns `{ 'tip.size': 'brushSizePx' }`, but toolOptionSlot only looks for `tip` in the share map. A size step still updates the tool's private value. The size should join the shared value, or the helper should reject this path until sharing supports it.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptions.ts
- size: design
- cause: leaf path emitted into a top-level share map
- confidence: sure

## A nested world-unit size bypasses the screen-pixel unit check
- where: packages/brush/src/brushSize.ts:39 (shareBrushSize)
- scenario: Give the documented `tip.size` option a numeric prefs leaf with `measure: 'length'` and call shareBrushSize with the default key. The helper looks for a root child literally named `tip.size`, treats the leaf as missing, and returns a share instead of requiring a custom key as it does for the same leaf at the root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unit validation only looks at root children
- confidence: sure

## The share cache retains custom keys for the lifetime of the module
- where: packages/brush/src/brushSize.ts:45 (shareBrushSize)
- scenario: An editor uses the documented custom-key form for world-unit brushes and scopes each key to a newly opened document so its brushes share within that document. Closing the document and releasing its tools and option store leaves the custom key and frozen share in the module's Map. Opening more documents grows the cache without a bound.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded module-level interning by caller-supplied strings
- confidence: sure

## Files read

packages/brush/src/brushSize.ts
packages/brush/src/index.ts

<!-- done: 3 findings, files read: 2 -->
