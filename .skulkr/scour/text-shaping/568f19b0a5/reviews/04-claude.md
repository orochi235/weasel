## glyphD caches path commands under any gid a caller passes, with no bound
- where: packages/text-shaping/src/shaper.ts:204 (HarfBuzzShaper.glyphD)
- scenario: a caller passes gids that aren't the face's glyph indices (out of range, negative, fractional, NaN, e.g. an index from another face or a computed value). Every distinct number becomes a new `rec.paths` key that holds an empty command list, so the map grows without limit for as long as the face's ArrayBuffer lives. A fractional gid also draws a glyph other than the one asked for: 1.5 reaches wasm as 1 and is cached under 1.5. The map should be capped, or the gid checked as an integer in `[0, numGlyphs)`, the way `shapes` and `#features` are capped.
- evidence: read (`rec.paths.set(gid, cmds)` runs on every miss; `glyphToJson` → `drawGlyph` passes the gid to wasm as a uint32)
- severity: low
- size: line
- cause: user-keyed cache without a bound or input check
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 1 findings, files read: 5 -->
