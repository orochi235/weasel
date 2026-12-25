## Character conformance rows accept visual indices outside the row
- where: packages/bidi/src/__fixtures__/parseConformance.ts:131 (parseBidiCharacterTest)
- scenario: Enter `0061;0;0;0;1` in a character fixture. The parser supplies index 1 for a one-character row, so the conformance harness reports a reordering failure. The malformed row should be diagnosed at parse time. Duplicate indices, missing kept indices, and indices of X9-removed characters also pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visual order tokens are checked as numbers without checking the kept-index permutation
- confidence: sure

## Editing a returned bracket record changes later analyses
- where: packages/bidi/src/tables.ts:194 (pairedBracket)
- scenario: A typed caller reads `pairedBracket(0x28)` and assigns `pair = 0x5d` on the returned record. Subsequent lookups now identify the closing square bracket as the partner for an opening parenthesis. In a forced LTR analysis of `א(ב)c`, N0 can no longer pair the parentheses and the closing parenthesis resolves to level 0 instead of level 1.
- evidence: read
- severity: medium
- fix: packages/bidi/src/types.ts
- size: line
- cause: mutable public object aliases a cached table entry
- confidence: sure

## The deep-run override can make coverage requirements impossible
- where: packages/bidi/src/pbt.fixture.ts:12 (runs)
- scenario: Set `WEASEL_PBT_RUNS=1` while running `resolve.pbt.test.ts`. The fixture lowers the property run count from 400 to 1, then the suite requires at least 200 samples in its `text` bucket and fails even when every generated assertion passes. The deep-run setting should preserve the normal run count when it cannot raise it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the deep-run override replaces the baseline without a lower bound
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

<!-- done: 3 findings, files read: 11 -->
