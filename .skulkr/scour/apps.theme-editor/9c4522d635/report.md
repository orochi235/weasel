# apps.theme-editor: saturation

Repeated blind reviews of the area `apps.theme-editor` (5 files, 266 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report apps.theme-editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.64 |    $0.20 |     0.9 |
|   3 | claude |        2 |   0 |        4 |   2 |   2 |        4.7 |    0.7 |    16.7% | $0.32 |    $0.28 |     0.6 |
|   4 | claude |        3 |   2 |        6 |   3 |   2 |        7.7 |    1.7 |    20.8% | $0.36 |    $0.25 |     0.9 |
|   5 | claude |        3 |   1 |        7 |   4 |   1 |        9.4 |    2.4 |    27.4% | $0.33 |    $0.26 |     0.6 |
|   6 | claude |        3 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    14.8% | $0.36 |    $0.31 |     0.8 |
|   7 | codex  |        1 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    15.3% | $0.22 |    $0.34 |     0.1 |
|   8 | codex  |        1 |   1 |        8 |   4 |   2 |       11.5 |    3.5 |    20.6% | $0.15 |    $0.32 |     0.2 |
|   9 | codex  |        4 |   4 |       12 |   8 |   2 |       26.2 |   14.2 |    35.9% | $0.23 |    $0.23 |     0.7 |
|  10 | codex  |        5 |   2 |       14 |   7 |   5 |       18.4 |    4.4 |    23.2% | $0.22 |    $0.21 |     0.7 |
|  11 | codex  |        5 |   1 |       15 |   7 |   3 |       22.4 |    7.4 |    20.8% | $0.22 |    $0.21 |     0.6 |
|  12 | codex  |        5 |   1 |       16 |   7 |   4 |       21.6 |    5.6 |    17.6% | $0.24 |    $0.22 |     0.8 |
|  13 | codex  |        5 |   1 |       17 |   8 |   3 |       26.8 |    9.8 |    18.4% | $0.23 |    $0.22 |     0.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        9 |       11.4 |    2.4 |    14.8% |       – |
| all sources    | Chao2     |        13 |       17 |       13.0 |   16.7 |    49.5% |       – |
| codex × claude | Chapman   |         – |       17 |       33.7 |   16.7 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                    | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | LEGO RGB parser checks the fields are digits but not their 0–255 range, so it emits an invalid hex color such as #3e72850                                              | apps/theme-editor/scripts/brand-colors.mjs:69                            |     1 |     1 |      1 | low      |
| D2  | Outputs are written one after another with no atomicity, so a failed Copic write leaves the LEGO table already replaced and the outputs at different revisions         | apps/theme-editor/scripts/gen-brand-colors.mjs:35                        |     1 |     1 |      4 | low      |
| D3  | decodeEntities throws a bare RangeError on an out-of-range numeric character reference instead of its own named error                                                  | apps/theme-editor/scripts/brand-colors.mjs:49 (decodeEntities)           |     2 |     0 |      4 | low      |
| D4  | decodeEntities matches named entity references case-insensitively but looks them up case-sensitively, so mixed-case names fail to decode                               | apps/theme-editor/scripts/brand-colors.mjs:47-51 (decodeEntities)        |     2 |     0 |      2 | low      |
| D5  | parseCopic drops a marker whose `number` is numeric 0 (falsy check)                                                                                                    | apps/theme-editor/scripts/brand-colors.mjs:96 (parseCopic)               |     4 |     0 |      1 | low      |
| D6  | parseCopic keeps duplicate marker codes instead of rejecting or deduplicating them                                                                                     | apps/theme-editor/scripts/brand-colors.mjs:96 (parseCopic)               |     4 |     0 |      1 | low      |
| D7  | The upstream fetches have no timeout, so the generator can hang forever                                                                                                | apps/theme-editor/scripts/gen-brand-colors.mjs:20 (get)                  |     5 |     0 |      1 | low      |
| D8  | A failed second rename of the staged outputs leaves one table updated, the other old, and a staged file behind, because the rename loop sits outside the error cleanup | apps/theme-editor/scripts/brand-colors.mjs:212 (output replacement loop) |     8 |     1 |      0 | low      |
| D9  | A failed palette write can leave a partial staging file behind                                                                                                         | apps/theme-editor/scripts/brand-colors.mjs:206 (writeTogether)           |     9 |     5 |      0 | low      |
| D10 | Concurrent palette refreshes can interleave and leave tables from different runs                                                                                       | apps/theme-editor/scripts/brand-colors.mjs:217 (publish)                 |     9 |     5 |      0 | low      |
| D11 | LEGO parsing can borrow attributes from outside the color card                                                                                                         | apps/theme-editor/scripts/brand-colors.mjs:84 (parseLego)                |     9 |     3 |      0 | medium   |
| D12 | The fetch helper drops the caller's cancellation signal                                                                                                                | apps/theme-editor/scripts/brand-colors.mjs:15 (get)                      |     9 |     5 |      0 | low      |
| D13 | parseLego silently skips a swatch whose format has changed, so the generated palette shrinks without an error                                                          | apps/theme-editor/scripts/brand-colors.mjs:87 (parseLego)                |    10 |     2 |      0 | medium   |
| D14 | parseCopic silently drops a marker whose sampled colour is blank instead of reporting it                                                                               | apps/theme-editor/scripts/brand-colors.mjs:122 (parseCopic)              |    10 |     1 |      0 | low      |
| D15 | An excluded LEGO swatch can abort palette generation                                                                                                                   | apps/theme-editor/scripts/brand-colors.mjs:86 (parseLego)                |    11 |     1 |      0 | low      |
| D16 | A directory at a palette output path is moved aside and replaced by a file instead of being rejected                                                                   | apps/theme-editor/scripts/brand-colors.mjs:222 (publish)                 |    12 |     1 |      0 | low      |
| D17 | One failed restore during rollback stops the remaining targets from being restored                                                                                     | apps/theme-editor/scripts/brand-colors.mjs:228 (publish)                 |    13 |     1 |      0 | low      |
