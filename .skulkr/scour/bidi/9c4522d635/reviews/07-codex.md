## Fixture parsers accept visual orders that cannot index their rows
- where: packages/bidi/src/__fixtures__/parseConformance.ts:126 (parseBidiCharacterTest), packages/bidi/src/__fixtures__/parseConformance.ts:191 (parseBidiTest)
- scenario: A one-character fixture is edited to read `0061;0;0;0;1`, or a one-class block uses `@Levels: 0`, `@Reorder: 1`, and `L; 2`. Both parsers accept index 1 even though the only valid index is 0. They also accept duplicate indices and indices whose levels are `x`. The expected visual order should be a permutation of the kept indices, with malformed expectations rejected at parse time.
- evidence: read
- severity: low
- fix: packages/bidi/src/__fixtures__/parseConformance.test.ts
- size: function
- cause: index parsing checks numeric syntax and range without validating against the levels
- confidence: sure

## Importing the fixture parsers requires the compressed fixtures on disk
- where: packages/bidi/src/__fixtures__/parseConformance.ts:207 (fixture directory initializer)
- scenario: A downstream test harness compiles the documented pure parser into an output tree that omits test assets and imports it to parse synthetic rows. With neither candidate directory containing `BidiTest.txt.gz`, the import throws before the harness can call either parser. Fixture discovery should run only when a caller requests an on-disk fixture.
- evidence: read
- severity: low
- fix: packages/bidi/src/__fixtures__/parseConformance.test.ts
- size: function
- cause: fixture discovery runs during module initialization
- confidence: sure

## A right-to-left override hides isolate boundaries from bracket pairing
- where: packages/bidi/src/sequences.ts:40 (buildSequences)
- scenario: In an LTR paragraph, pass `\u202Ba(\u202C\u202E\u2067א\u2069\u202C\u202Bb)c\u202C`. The RLO rewrites the RLI and PDI to R at level 1. BD13 should still connect the two level-1 runs across the level-3 isolate so N0 sees the parentheses as a pair. The intervening overridden R types make the pair resolve R, leaving the closing parenthesis at level 1. The implementation loses the isolate link, so the closing parenthesis instead resolves L between `b` and `c` and rises to level 2.
- evidence: read
- severity: low
- fix: packages/bidi/src/resolve.ts, packages/bidi/src/explicit.ts
- size: function
- cause: sequence topology is derived from override-rewritten types
- confidence: sure

## Editing a returned bracket record changes later analyses
- where: packages/bidi/src/tables.ts:194 (pairedBracket)
- scenario: A caller looks up `pairedBracket(0x28)`, then sets the returned mutable `pair` field to map its local record to a replacement glyph. Later callers and N0 see the replacement as Unicode's actual closing partner for `(`. A caller's local edit should leave the shared Unicode lookup intact.
- evidence: read
- severity: low
- fix: packages/bidi/src/types.ts, packages/bidi/scripts/gen-bidi-tables.mjs
- size: design
- cause: public lookup exposes mutable cached records
- confidence: sure

## The canonical-bracket example uses a different opening bracket
- where: packages/bidi/src/tables.ts:218 (canonicalBracket)
- scenario: Use the documented example `a⟨b.1〉` to check cross-form pairing. Its opener is U+27E8, which expects U+27E9, while its closer is U+3009, which canonicalizes to U+232A. The example does not form the claimed pair. Using U+2329 as the opener demonstrates the documented equivalence.
- evidence: read
- severity: low
- fix: packages/bidi/scripts/gen-bidi-tables.mjs
- size: line
- cause: example uses the mathematical angle bracket
- confidence: sure

## Files read

packages/bidi/src/__fixtures__/parseConformance.ts
packages/bidi/src/explicit.ts
packages/bidi/src/implicit.ts
packages/bidi/src/index.ts
packages/bidi/src/paragraph.ts
packages/bidi/src/pbt.fixture.ts
packages/bidi/src/reorder.ts
packages/bidi/src/resolve.ts
packages/bidi/src/sequences.ts
packages/bidi/src/tables.ts
packages/bidi/src/types.ts

<!-- done: 5 findings, files read: 11 -->
