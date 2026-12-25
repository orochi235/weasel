## The fixture parsers accept invalid visual orders
- where: packages/bidi/src/__fixtures__/parseConformance.ts:131 (parseBidiCharacterTest), packages/bidi/src/__fixtures__/parseConformance.ts:165 (parseBidiTest)
- scenario: Parsing `0041;0;0;0;1` for a one-letter fixture succeeds and returns an out-of-range index. The same happens with an `@Reorder: 1` block for one L character. Both parsers should reject an order that fails to enumerate the non-X9 positions exactly once, including orders made stale by a new @Levels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: index tokens are validated independently of the levels
- confidence: sure

## Importing the text parsers requires the compressed fixtures on disk
- where: packages/bidi/src/__fixtures__/parseConformance.ts:207 (FIXTURE_DIR)
- scenario: A test imports the documented pure parser to check an inline fixture in a checkout or test bundle without the gzipped data. Module evaluation throws before it can parse the supplied text. Directory discovery belongs on the loading path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eager filesystem lookup at module evaluation
- confidence: sure

## A paired-bracket result can corrupt all later analyses
- where: packages/bidi/src/tables.ts:194 (pairedBracket)
- scenario: A caller gets the metadata for `(` and sets its writable `pair` field to `]` while preparing a local mapping. Later, analyzing ordinary text with parentheses no longer recognizes the original pair because N0 reads that same object from the shared table. The lookup should prevent mutation of the table through its result.
- evidence: read
- severity: medium
- fix: packages/bidi/src/types.ts, packages/bidi/scripts/gen-bidi-tables.mjs
- size: function
- cause: cache exposes mutable records by reference
- confidence: sure

## The L4 interface loses characters that require a mirrored glyph without a code-point substitute
- where: packages/bidi/src/index.ts:66 (BidiEngine.mirror), packages/bidi/src/tables.ts:204 (mirrorOf)
- scenario: Hebrew text with U+222B INTEGRAL between Hebrew letters puts the integral at an odd level. It has Bidi_Mirrored=Yes and no Bidi_Mirroring_Glyph mapping, so the engine returns the same null it returns for an ordinary unmirrored letter. The text glyph substitution path in packages/text/src/visualGraphemes.ts leaves it unchanged and cannot request a mirrored glyph for that character.
- evidence: read
- severity: low
- fix: packages/bidi/scripts/gen-bidi-tables.mjs, packages/text/src/visualGraphemes.ts, packages/text/src/layout/bidiSeam.ts, packages/text/src/layout/mirrorEntries.ts
- size: design
- cause: code-point substitutions alone cannot represent the Bidi_Mirrored property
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
