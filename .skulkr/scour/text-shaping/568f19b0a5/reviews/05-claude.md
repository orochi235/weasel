## The per-face shaping cache is bounded by entry count only, and each key holds the whole shaped text
- where: packages/text-shaping/src/shaper.ts:150 (HarfBuzzShaper.shape)
- scenario: a document shaping long paragraphs (say 50 kB each, one `shape` call per paragraph) in one face keeps up to 512 keys of the full text plus every paragraph's glyph array (about one six-field object per character) alive until the 513th distinct shaping clears the map. That comes to tens of MB per face, and it multiplies across faces, since each `FaceRecord` has its own 512. The bound counts entries, not size, so long text has no ceiling short of 512 × the text length.
- evidence: read
- severity: low
- size: function
- cause: count-only cache bound with unbounded key/value size
- confidence: likely

## `glyphD` caches path commands under any number a caller passes, valid glyph or not
- where: packages/text-shaping/src/shaper.ts:204 (HarfBuzzShaper.glyphD)
- scenario: `glyphD(face, gid)` with a gid outside the face (a stale gid kept from another face, `-1`, `1.5`, `NaN`) calls `glyphToJson`, gets `[]` back, and stores it in `rec.paths` under that number. The map has no limit, so a caller sweeping gids, or one feeding gids from a different face, grows it without end. It should stop at the face's glyph count: only cache integer gids in `[0, numGlyphs)`, or refuse the rest.
- evidence: read
- severity: low
- size: line
- cause: cache keyed on unvalidated input
- confidence: sure

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 2 findings, files read: 5 -->
