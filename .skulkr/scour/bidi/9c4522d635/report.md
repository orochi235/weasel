# bidi: saturation

Repeated blind reviews of the area `bidi` (11 files, 1380 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.24). The next defect should cost about $0.11. `skulkr scour report bidi` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | codex  |        1 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.14 |    $0.10 |     0.3 |
|   3 | codex  |        0 |   0 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.13 |    $0.14 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        3.3 |    0.3 |    33.3% |       – |
| all sources | Chao2     |         3 |        3 |        3.0 |    0.3 |    33.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------|------:|------:|----------|
| D1  | Scalar tokens with trailing junk (e.g. 0061junk) are parsed by Number.parseInt as a valid code point instead of being rejected                           | packages/bidi/src/__fixtures__/parseConformance.ts:99  |     1 |     2 | low      |
| D2  | Scalar validation accepts integers outside the Unicode scalar range instead of rejecting them                                                            | packages/bidi/src/__fixtures__/parseConformance.ts:99  |     1 |     1 | low      |
| D3  | The direction-mask hex field is parsed by a prefix-tolerant conversion, so a mask with trailing junk is accepted as a different mask instead of rejected | packages/bidi/src/__fixtures__/parseConformance.ts:181 |     2 |     1 | low      |
