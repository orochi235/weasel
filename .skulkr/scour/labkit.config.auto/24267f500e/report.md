# labkit.config.auto: saturation

Repeated blind reviews of the area `labkit.config.auto` (5 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.82. `skulkr scour report labkit.config.auto` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.91 |    $0.46 |     1.6 |
|   2 | claude |        2 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.68 |    $0.53 |     1.7 |
|   3 | claude |        3 |   1 |        5 |   4 |   0 |        9.0 |    4.0 |    42.9% | $0.62 |    $0.44 |     1.4 |
|   4 | claude |        2 |   0 |        5 |   3 |   1 |        6.1 |    1.1 |    27.3% | $0.60 |    $0.56 |     1.4 |
|   5 | claude |        2 |   1 |        6 |   4 |   1 |        8.4 |    2.4 |    32.3% | $0.54 |    $0.56 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         5 |        6 |        8.4 |    2.4 |    32.3% |       – |
| all sources | Chao2     |         6 |        7 |        5.0 |    3.3 |    25.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                      | where                                                           | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|-------:|----------|
| D1  | Auto resolvers reading nested auto paths get undefined when the nested auto is declared later, and nested dependency cycles bypass the cycle check, because the demand proxy intercepts only top-level keys | packages/labkit/src/config/autoConfig.ts:106                    |     – |      0 | medium   |
| D2  | Epoch ref mutated during render lets an abandoned speculative render invalidate committed auto reports                                                                                                      | packages/labkit/src/config/autoReports.ts:55                    |     3 |      1 | medium   |
| D3  | A bare AUTO written at a group with no auto leaf beneath it adds the group's own path to the auto set                                                                                                       | packages/labkit/src/config/autoConfig.ts:163 (applyConfigWrite) |     1 |      5 | medium   |
| D4  | defaults() writes a key for every value-less node (action, label, separator, alias)                                                                                                                         | packages/labkit/src/config/builder.ts:247 (shapeDefaults)       |     1 |      1 | low      |
| D5  | Pinning and then unpinning again within one batched render leaves the previous auto stretch's report in place instead of invalidating it                                                                    | packages/labkit/src/config/autoReports.ts:34 (advance)          |     2 |      1 | low      |
| D6  | resolveAutoConfig drops the value of a leaf that cannot be auto when its path is in the auto set                                                                                                            | packages/labkit/src/config/autoConfig.ts:57 (resolveAutoConfig) |     3 |      2 | medium   |
| D7  | A resolver that reads its own key throws "auto resolver cycle" instead of getting its own non-auto value                                                                                                    | packages/labkit/src/config/autoConfig.ts:118 (demand, get trap) |     5 |      1 | low      |
