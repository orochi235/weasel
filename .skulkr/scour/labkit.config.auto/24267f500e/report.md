# labkit.config.auto: saturation

Repeated blind reviews of the area `labkit.config.auto` (7 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report labkit.config.auto` rewrites this file from the ledger.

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
|   6 | codex  |        0 |   0 |        6 |   4 |   1 |        8.5 |    2.5 |    33.1% | $0.14 |    $0.58 |     0.0 |
|   7 | codex  |        5 |   5 |       11 |   9 |   1 |       26.4 |   15.4 |    54.2% | $0.30 |    $0.34 |     1.3 |
|   8 | codex  |        6 |   3 |       14 |   9 |   4 |       22.9 |    8.9 |    36.3% | $0.30 |    $0.29 |     1.2 |
|   9 | codex  |        9 |   7 |       21 |  16 |   2 |       77.9 |   56.9 |    50.0% | $0.37 |    $0.21 |     1.7 |
|  10 | codex  |        7 |   2 |       23 |  16 |   3 |       61.4 |   38.4 |    40.4% | $0.27 |    $0.21 |     0.9 |
|  11 | codex  |        7 |   0 |       23 |  11 |   8 |       29.9 |    6.9 |    21.3% | $0.27 |    $0.22 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       17 |       19.9 |    2.9 |    14.7% |       – |
| all sources    | Chao2     |        12 |       24 |       11.0 |  101.0 |    80.8% |       – |
| claude × codex | Chapman   |         – |       23 |      125.0 |  102.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                      | where                                                                      | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Auto resolvers reading nested auto paths get undefined when the nested auto is declared later, and nested dependency cycles bypass the cycle check, because the demand proxy intercepts only top-level keys | packages/labkit/src/config/autoConfig.ts:106                               |     – |      0 |     0 | medium   |
| D2  | Epoch ref mutated during render lets an abandoned speculative render invalidate committed auto reports                                                                                                      | packages/labkit/src/config/autoReports.ts:55                               |     3 |      1 |     0 | medium   |
| D3  | A bare AUTO written at a group with no auto leaf beneath it adds the group's own path to the auto set                                                                                                       | packages/labkit/src/config/autoConfig.ts:163 (applyConfigWrite)            |     1 |      5 |     0 | medium   |
| D4  | defaults() writes a key for every value-less node (action, label, separator, alias)                                                                                                                         | packages/labkit/src/config/builder.ts:247 (shapeDefaults)                  |     1 |      1 |     0 | low      |
| D5  | Pinning and then unpinning again within one batched render leaves the previous auto stretch's report in place instead of invalidating it                                                                    | packages/labkit/src/config/autoReports.ts:34 (advance)                     |     2 |      1 |     0 | low      |
| D6  | resolveAutoConfig drops the value of a leaf that cannot be auto when its path is in the auto set                                                                                                            | packages/labkit/src/config/autoConfig.ts:57 (resolveAutoConfig)            |     3 |      2 |     0 | medium   |
| D7  | A resolver that reads its own key throws "auto resolver cycle" instead of getting its own non-auto value                                                                                                    | packages/labkit/src/config/autoConfig.ts:118 (demand, get trap)            |     5 |      1 |     0 | low      |
| D8  | Spreading config inside an auto resolver demands every auto key, which can produce a cycle that depends on declaration order                                                                                | packages/labkit/src/config/autoConfig.ts:160 (demand)                      |     7 |      0 |     1 | medium   |
| D9  | An auto resolver can miss a nested auto value when the group holding it is absent from the config                                                                                                           | packages/labkit/src/config/autoConfig.ts:138 (demand)                      |     7 |      0 |     4 | medium   |
| D10 | Writes can record settings that can only be pinned as auto                                                                                                                                                  | packages/labkit/src/config/autoConfig.ts:210 (applyConfigWrite)            |     7 |      0 |     2 | medium   |
| D11 | Auto reports keep their values after their paths are pinned                                                                                                                                                 | packages/labkit/src/config/autoReports.ts:65 (useAutoReports)              |     7 |      0 |     4 | low      |
| D12 | Relabeling an enum can write values outside the inferred config type                                                                                                                                        | packages/labkit/src/config/builder.ts:135 (EnumNode.labels)                |     7 |      0 |     5 | medium   |
| D13 | Writing a field of an auto object leaves the object unpinned and hides the edit                                                                                                                             | packages/labkit/src/config/autoConfig.ts:213 (applyConfigWrite)            |     8 |      0 |     1 | medium   |
| D14 | Schema defaults claim presentation-only keys that are absent at runtime                                                                                                                                     | packages/labkit/src/config/builder.ts:350 (f.schema)                       |     8 |      0 |     2 | low      |
| D15 | A blank schema key collides with the whole-config write path                                                                                                                                                | packages/labkit/src/config/builder.ts:349 (f.schema)                       |     8 |      0 |     1 | low      |
| D16 | Replacing an answer source can leave answers cached from the previous source                                                                                                                                | packages/labkit/src/config/asker.ts:52 (useAskedSchema)                    |     9 |      0 |     2 | medium   |
| D17 | Presence checks between auto resolvers can make the result depend on schema order                                                                                                                           | packages/labkit/src/config/autoConfig.ts:129 (demand)                      |     9 |      0 |     2 | medium   |
| D18 | Cloning a nested config group inside an auto resolver throws                                                                                                                                                | packages/labkit/src/config/autoConfig.ts:139 (demand)                      |     9 |      0 |     1 | medium   |
| D19 | The documented report effect fails to republish an unchanged result after unpinning                                                                                                                         | packages/labkit/src/config/autoReports.ts:66 (useAutoReports)              |     9 |      0 |     1 | medium   |
| D20 | A delayed report from a previous auto stretch can overwrite the current result                                                                                                                              | packages/labkit/src/config/autoReports.ts:66 (useAutoReports)              |     9 |      0 |     2 | medium   |
| D21 | Auto modifiers promise behavior on action buttons that cannot hold auto values                                                                                                                              | packages/labkit/src/config/baseNode.ts:172 (BaseNode.auto, initial, quote) |     9 |      0 |     2 | low      |
| D22 | Binding an action discards the receiver used by a prefs action method                                                                                                                                       | packages/labkit/src/config/boundAction.ts:18 (boundAction)                 |     9 |      0 |     1 | low      |
| D23 | Auto resolution exposes inherited (prototype) values for settings absent from the config                                                                                                                    | packages/labkit/src/config/autoConfig.ts:154 (demand)                      |    10 |      0 |     1 | low      |
| D24 | Writing a cyclic record overflows the stack before it reaches the store                                                                                                                                     | packages/labkit/src/config/autoConfig.ts:226 (withoutAuto)                 |    10 |      0 |     2 | low      |
