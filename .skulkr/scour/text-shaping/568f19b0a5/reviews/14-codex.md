## The bracket generator emits guillemets that the itemizer cannot match

- where: packages/text-shaping/src/pbt.fixture.ts:55 (bracketed)
- scenario: Selecting `«` and `»` around Hebrew following Latin exercises two ordinary punctuation characters because neither guillemet has a Unicode Bidi_Paired_Bracket entry. The generator labels this a paired stretch, but it cannot exercise the matching-close branch or produce the bracket-induced cut the property suite tallies.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/pbt.fixture.ts
- size: line
- cause: punctuation pair absent from the itemizer's bracket table
- confidence: sure

## A bracket-only piece loses the script assigned by the itemizer

- where: packages/text-shaping/src/shaper.ts:193 (#piece)
- scenario: Shape `a (שלום)123` with a font whose tabular digit feature is registered under `latn` and request `tnum`. The itemizer assigns `)123` to Latin from the opening bracket, but only forwards direction. HarfBuzz sees only Common characters in that buffer, so it guesses no script and can miss the Latin substitution, even though the same digits in `a123` receive it.
- evidence: read
- severity: medium
- fix: packages/text-shaping/src/scripts.ts, packages/text-shaping/src/shaper.ts
- size: function
- cause: script identity discarded at the shaping boundary
- confidence: sure

## Distinct language tags accumulate for the lifetime of the shaper

- where: packages/text-shaping/src/shaper.ts:191 (#piece)
- scenario: An application imports documents with BCP 47 private-use tags such as `en-x-project1` and `en-x-project2` and shapes a nonempty run for each. Every distinct tag goes through HarfBuzz's language interning, which retains it across buffer destruction and shape-cache eviction. Retained language storage keeps growing even after the documents and their faces are released.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: design
- cause: process-lifetime interning of caller-supplied tags
- confidence: likely

## Files read

packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 3 findings, files read: 5 -->
