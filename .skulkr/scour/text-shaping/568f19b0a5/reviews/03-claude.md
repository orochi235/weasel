# text-shaping findings

## glyphD caches an entry for every gid a caller passes, valid or not, with no bound
- where: packages/text-shaping/src/shaper.ts:216 (HarfBuzzShaper.glyphD)
- scenario: `glyphD(face, gid)` is called with gids that are not glyphs of the face: out of range (`70000`, `-1`), fractional (`1.5`, from arithmetic on a gid), or computed. HarfBuzz coerces or rejects each and answers an empty outline, and `rec.paths.set(gid, cmds)` keeps one entry per distinct number for as long as the font's ArrayBuffer lives. A long-lived face drawn with drifting or computed gids grows its path cache without limit. It should either refuse a gid that is not an integer in `[0, numGlyphs)` or key and bound the cache so only real glyphs are held.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: line
- cause: unvalidated cache key
- confidence: sure

## The face cache is keyed by ArrayBuffer identity, but HarfBuzz holds a copy of the bytes, so a reused buffer returns the old font
- where: packages/text-shaping/src/shaper.ts:116 (HarfBuzzShaper.#face)
- scenario: a caller reads font files into one pooled `ArrayBuffer` (or overwrites a buffer it already passed in) and then calls `shape(buf, …)` or `glyphD(buf, …)` with a different font's bytes in it. `#faces.get(bytes)` hits, and `hb.Blob` had copied the first font into WebAssembly memory (`vendor/harfbuzzjs/index.js:213-216`). So the second font is shaped and drawn with the first font's glyphs, advances and cached shapings, and nothing signals it. Either the contract should say a face's bytes must never change once passed, or the key needs to notice the change (detach check, length or hash).
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: identity key over copied contents
- confidence: likely

## hasFeature answers false for kerning HarfBuzz applies from a legacy `kern` table, or for AAT `morx`/`kerx`
- where: packages/text-shaping/src/shaper.ts:124 (HarfBuzzShaper.#face, `features` set), :232 (hasFeature)
- scenario: many TrueType fonts (older system fonts, Apple's AAT fonts) kern through a `kern` table or `kerx`, with no GPOS `kern` feature. `shape` kerns them, because HarfBuzz falls back to those tables, but `hasFeature(face, 'kern')` reads only GSUB and GPOS feature tags and answers false. A consumer that offers a kerning toggle only when `hasFeature` says so hides a toggle that would work. The doc says "in its substitutions or positioning", and a `kern` table is positioning.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: feature set read from GSUB/GPOS only
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 3 findings, files read: 5 -->
