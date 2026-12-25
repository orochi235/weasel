## Bracket lookup exposes mutable global table entries
- where: packages/bidi/src/tables.ts:194 (pairedBracket)
- scenario: A caller obtains the descriptor for `(` and changes its writable `pair` field to `]`, for example while preparing a custom bracket mapping. The next call still reports that change, and the default engine stops recognizing the standard parenthesis pair. The Unicode lookup should continue to report its original mapping.
- evidence: read
- severity: medium
- fix: packages/bidi/src/types.ts
- size: function
- cause: shared mutable lookup value returned directly
- confidence: sure

## Directional overrides break isolating run sequence links
- where: packages/bidi/src/sequences.ts:40 (buildSequences)
- scenario: Analyze LTR text with classes `RLE ( PDF RLO LRI a PDI PDF RLE a ) a PDF`, where parentheses are ON and letters are L. The level-1 runs should link across the isolate. Both delimiters have already been rewritten to R, so the matcher misses the link. This leaves the closing parenthesis between two L characters in a separate sequence, giving it level 2. With the link, N0 sees the R delimiters inside the bracket pair and assigns both parentheses level 1.
- evidence: read
- severity: medium
- fix: packages/bidi/src/explicit.ts, packages/bidi/src/resolve.ts
- size: function
- cause: sequence topology inferred from overridden types
- confidence: sure

## Conformance parsers accept impossible visual orders
- where: packages/bidi/src/__fixtures__/parseConformance.ts:131 (parseBidiCharacterTest)
- scenario: A caller parsing a fixture edited to contain `0061 0062;0;0;0 0;0 0` gets a case whose expected order repeats index 0 and drops index 1. Likewise, `@Levels: 0 0` and `@Reorder: 0 2` followed by `L L; 2` produces an out-of-range expected index in the class parser. Both should diagnose corrupt test data at parse time instead of passing an impossible expectation to the algorithm test.
- evidence: read
- severity: low
- size: function
- cause: index validation checks numeric syntax without checking the retained positions
- confidence: sure

## The canonical bracket example uses a non-equivalent opening bracket
- where: packages/bidi/src/tables.ts:218 (canonicalBracket)
- scenario: A reader takes the documented example `a⟨b.1〉` and expects U+27E8 and U+3009 to pair. The opening bracket expects U+27E9 and the closing bracket canonicalizes to U+232A. An opening U+2329 would demonstrate the mixed pair described by the comment.
- evidence: read
- severity: low
- size: line
- cause: wrong opening angle bracket in the example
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

<!-- done: 4 findings, files read: 11 -->
