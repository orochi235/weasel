## Conformance parsers accept invalid visual orders as expected results
- where: packages/bidi/src/__fixtures__/parseConformance.ts:92 (parseIndices)
- scenario: Parsing the character fixture row `0061;0;0;0;1` succeeds and returns visual index 1 for a one-character input. The class fixture equivalent `@Levels: 0\n@Reorder: 1\nL; 7` also succeeds. The documented expectation is an order of the retained input indices, so both should reject the invalid expectation at parse time.
- evidence: read
- severity: low
- size: function
- cause: visual indices are validated as integers without validating the permutation against resolved levels
- confidence: sure

## Bracket lookup exposes the mutable entries used by subsequent analyses
- where: packages/bidi/src/tables.ts:194 (pairedBracket)
- scenario: A consumer looks up `pairedBracket(0x28)` and edits its writable `pair` field to normalize or customize its local result. Every subsequent lookup sees the edit, and N0 stops matching ordinary ASCII parentheses in unrelated calls to `analyze`. Lookup results should preserve the Unicode table across calls.
- evidence: read
- severity: medium
- fix: packages/bidi/scripts/gen-bidi-tables.mjs, packages/bidi/src/tables.ts, packages/bidi/src/types.ts
- size: line
- cause: public lookup returns its cached object by reference
- confidence: sure

## Overrides erase isolate boundaries needed to resolve surrounding brackets
- where: packages/bidi/src/sequences.ts:40 (buildSequences)
- scenario: Analyze the LTR paragraph `\u202Aא(ב\u202C\u202D\u2067ג\u2069\u202C\u202A)ד\u202C`. After X9, the opener and RLI are in the first level-2 run, and the PDI and closer are in the second. The override gives RLI and PDI class L, so matching on rewritten classes splits the outer runs. The opener between Hebrew letters becomes level 3 by N1. Linking the runs by the original isolate boundaries lets N0 see the full pair and the enclosed L classes, keeping the opener at level 2.
- evidence: read
- severity: low
- fix: packages/bidi/src/sequences.ts, packages/bidi/src/resolve.ts
- size: function
- cause: isolate topology is rebuilt from override-rewritten classes
- confidence: sure

## Depth coverage depends on randomly accumulating enough pushes
- where: packages/bidi/src/pbt.fixture.ts:74 (deepParagraph)
- scenario: The default 400-run analysis property in `resolve.pbt.test.ts` requires at least ten cases to reach explicit level 124 or 125. The deep generator samples length and every formatting character independently, so a valid seed can generate many deep inputs without producing ten near-limit cases. An otherwise correct resolver then fails the tally. The generator should deliberately produce inputs in the near-limit and overflow cases the property requires.
- evidence: read
- severity: low
- size: function
- cause: required boundary coverage is left to unconditioned random sampling
- confidence: likely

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
