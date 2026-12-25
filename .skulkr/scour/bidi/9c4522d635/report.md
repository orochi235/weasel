# bidi: saturation

Repeated blind reviews of the area `bidi` (11 files, 1380 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report bidi` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | codex  |        1 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.14 |    $0.10 |     0.3 |
|   3 | codex  |        0 |   0 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.13 |    $0.14 |     0.2 |
|   4 | codex  |        3 |   3 |        6 |   5 |   1 |        9.8 |    3.8 |    63.0% | $0.29 |    $0.12 |     1.2 |
|   5 | codex  |        4 |   2 |        8 |   5 |   3 |       11.3 |    3.3 |    35.0% | $0.30 |    $0.13 |     1.0 |
|   6 | codex  |        4 |   1 |        9 |   5 |   2 |       14.2 |    5.2 |    28.7% | $0.26 |    $0.14 |     0.9 |
|   7 | codex  |        5 |   2 |       11 |   6 |   2 |       18.7 |    7.7 |    25.7% | $0.30 |    $0.14 |     1.3 |
|   8 | codex  |        4 |   1 |       12 |   5 |   4 |       14.7 |    2.7 |    15.7% | $0.30 |    $0.16 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.2 |    1.2 |     9.1% |       – |
| all sources | Chao2     |         8 |       12 |        8.0 |    2.7 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Scalar tokens with trailing junk (e.g. 0061junk) are parsed by Number.parseInt as a valid code point instead of being rejected                           | packages/bidi/src/__fixtures__/parseConformance.ts:99                                         |     1 |     2 | low      |
| D2  | Scalar validation accepts integers outside the Unicode scalar range instead of rejecting them                                                            | packages/bidi/src/__fixtures__/parseConformance.ts:99                                         |     1 |     1 | low      |
| D3  | The direction-mask hex field is parsed by a prefix-tolerant conversion, so a mask with trailing junk is accepted as a different mask instead of rejected | packages/bidi/src/__fixtures__/parseConformance.ts:181                                        |     2 |     1 | low      |
| D4  | Character conformance rows accept visual indices outside the row instead of rejecting them                                                               | packages/bidi/src/__fixtures__/parseConformance.ts:131 (parseBidiCharacterTest)               |     4 |     5 | low      |
| D5  | pairedBracket returns a shared mutable bracket record, so editing a returned record changes later analyses                                               | packages/bidi/src/tables.ts:194 (pairedBracket)                                               |     4 |     5 | medium   |
| D6  | The deep-run override of the run count can make the property tests' coverage requirements impossible to meet                                             | packages/bidi/src/pbt.fixture.ts:12 (runs)                                                    |     4 |     1 | low      |
| D7  | Overrides erase the isolate boundaries needed to resolve surrounding brackets                                                                            | packages/bidi/src/sequences.ts:40 (buildSequences)                                            |     5 |     3 | medium   |
| D8  | The deep-paragraph generator reaches depth only if enough pushes accumulate at random, so depth coverage is not guaranteed                               | packages/bidi/src/pbt.fixture.ts:74 (deepParagraph)                                           |     5 |     1 | low      |
| D9  | The canonical bracket example uses an opening bracket that is not canonically equivalent to the one it is paired with                                    | packages/bidi/src/tables.ts:218 (canonicalBracket)                                            |     6 |     2 | low      |
| D10 | parseBidiTest accepts visual orders whose indices fall outside the row instead of rejecting them                                                         | packages/bidi/src/__fixtures__/parseConformance.ts:191 (parseBidiTest)                        |     7 |     2 | low      |
| D11 | Importing the fixture parsers requires the compressed fixtures to be on disk, because the fixture directory is resolved at module load                   | packages/bidi/src/__fixtures__/parseConformance.ts:207 (fixture directory initializer)        |     7 |     2 | low      |
| D12 | The L4 mirroring interface loses characters that require a mirrored glyph but have no code-point substitute                                              | packages/bidi/src/index.ts:66 (BidiEngine.mirror), packages/bidi/src/tables.ts:204 (mirrorOf) |     8 |     1 | low      |
