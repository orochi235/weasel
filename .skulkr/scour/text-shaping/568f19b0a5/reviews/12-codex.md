## The bracket generator treats guillemets as a Unicode bidi bracket pair
- where: packages/text-shaping/src/pbt.fixture.ts:55 (bracketed)
- scenario: The generator selects « and » around Hebrew following Latin. These characters are mirrored punctuation but have no Bidi_Paired_Bracket entries, so the closing guillemet cannot exercise the branch that restores the opener's script. One of the five choices intended to exercise paired brackets generates ordinary punctuation instead.
- evidence: read
- severity: low
- size: line
- cause: mirrored punctuation mistaken for a paired bracket
- confidence: sure

## A restored script is lost when a bracket and digits form their own piece
- where: packages/text-shaping/src/shaper.ts:193 (HarfBuzzShaper.#piece)
- scenario: Shape `متن (ABC) 123` with Urdu selected and an Arabic face that localizes ASCII digits in its Arabic Urdu LangSys. The closing bracket restores the Arabic piece, which also contains the trailing digits. Neither the bracket nor the ASCII digits tells HarfBuzz to select Arabic, so guessing the buffer script misses the Arabic digit forms that would apply to the same digits in `متن 123`.
- evidence: read
- severity: medium
- fix: packages/text-shaping/src/scripts.ts
- size: design
- cause: script identity discarded at the segmentation boundary
- confidence: sure

## Distinct language tags accumulate for the lifetime of the shaper
- where: packages/text-shaping/src/shaper.ts:191 (HarfBuzzShaper.#piece)
- scenario: A persistent document editor lays out imported runs whose BCP 47 tags contain distinct private-use suffixes, such as `ar-x-doc-00000001` and `ar-x-doc-00000002`. Each new tag reaches HarfBuzz's language interning table. Closing the documents and evicting their shapes leaves the interned tags alive in the singleton WebAssembly instance. The shape cache limits do not bound this table.
- evidence: read
- severity: low
- size: design
- cause: unbounded HarfBuzz language interning
- confidence: likely

## Files read

packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 3 findings, files read: 5 -->
