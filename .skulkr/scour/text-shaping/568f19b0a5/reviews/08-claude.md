# text-shaping findings

## SCRIPT_NAMES omits Chisoi, a Unicode 17 script, so its letters join their neighbors' pieces
- where: packages/text-shaping/src/scripts.ts:14 (SCRIPT_NAMES)
- scenario: the list claims "every value of the Unicode Script property through Unicode 17" and carries 17's Sidetic, Tai_Yo, Beria_Erfe and Tolong_Siki, but not Chisoi (also added in 17.0, from memory of the 17.0 script list). On a runtime with Unicode 17, a Chisoi letter is neither SHARED nor tested, so `scriptOf` returns null and it is shaped inside the preceding piece under that piece's script and direction, instead of a piece of its own.
- evidence: read (the list); that Chisoi is in 17.0 is recall, not checked against Scripts.txt
- severity: low
- fix: packages/text-shaping/src/scripts.ts
- size: line
- cause: incomplete hand-kept script list
- confidence: likely

## glyphD accepts a non-integer or NaN gid, draws another glyph's outline and caches it under the bad key
- where: packages/text-shaping/src/shaper.ts:216 (HarfBuzzShaper.glyphD)
- scenario: `glyphD(face, 3.5)` reaches `font.glyphToJson(3.5)`. The wasm boundary truncates the value to 3, so the call returns glyph 3's path and caches it under 3.5. `glyphD(face, NaN)` likewise returns `.notdef`'s outline (gid 0) rather than throwing or returning null. The offsets get validated with a RangeError, but `gid` gets no check at all. An integer gid past the face's glyph count also caches an empty entry per distinct value, which `paths` never prunes.
- evidence: read
- severity: low
- size: line
- cause: gid not validated as a non-negative integer
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 2 findings, files read: 5 -->
