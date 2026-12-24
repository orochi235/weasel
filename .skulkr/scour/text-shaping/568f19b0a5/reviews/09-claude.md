## Every shaped piece allocates a HarfBuzz buffer in the wasm heap that is freed only when the JS garbage collector finalizes it
- where: packages/text-shaping/src/shaper.ts:166 (HarfBuzzShaper#piece)
- scenario: a layout that shapes many uncached strings (editing a paragraph, scrolling a long document; each `shape` call runs once per script piece) does `new hb.Buffer()` on every piece. The vendored harfbuzzjs Buffer has no explicit destroy here and relies on a `FinalizationRegistry` (vendor index.js:9-15, 1801). JS GC is not driven by wasm-heap pressure, so `hb_buffer_t`s and their glyph arrays pile up until a collection happens to run, and wasm linear memory, which never shrinks, grows to the high-water mark. One buffer, reused with `reset()`/`clearContents()` between pieces, or freed right after `getGlyphPositions`, would bound it.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: per-call wasm allocation left to finalizers
- confidence: likely

## `hasFeature` answers false for kerning a face carries only in a legacy `kern` table, which HarfBuzz still applies
- where: packages/text-shaping/src/shaper.ts:125 (HarfBuzzShaper#face, the `features` set), shaper.ts:228 (hasFeature)
- scenario: a TrueType face with a `kern` table and no GPOS `kern` feature, which is common among older fonts. `hasFeature(face, 'kern')` returns false because the set is built only from GSUB and GPOS feature tags, yet `shape(face, 'AV')` kerns the pair, since HarfBuzz falls back to the `kern` table. A caller that gates kerning, or a UI toggle, on `hasFeature` reports the face as having no kerning when shaping does kern it. Either the doc ("in its substitutions or positioning") or the check is wrong for this case.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: line
- cause: feature set reads only GSUB/GPOS
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 2 findings, files read: 5 -->
