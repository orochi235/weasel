# labkit.config.resolve: saturation

Repeated blind reviews of the area `labkit.config.resolve` (8 files, 1001 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.41, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.41. `skulkr scour report labkit.config.resolve` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.43 |    $0.04 |     2.6 |
|   3 | codex  |       11 |   2 |       14 |   4 |  10 |       14.5 |    0.5 |     4.8% | $0.33 |    $0.06 |     2.3 |
|   4 | codex  |       15 |   5 |       19 |   8 |   2 |       31.0 |   12.0 |    17.6% | $0.41 |    $0.06 |     2.6 |
|   5 | codex  |       12 |   1 |       20 |   6 |   4 |       23.6 |    3.6 |     8.8% | $0.31 |    $0.07 |     2.4 |
|   6 | codex  |        9 |   9 |       29 |  15 |   4 |       52.4 |   23.4 |    22.6% | $0.43 |    $0.07 |     1.9 |
|   7 | codex  |        5 |   1 |       30 |  12 |   8 |       37.7 |    7.7 |    15.1% | $0.35 |    $0.08 |     1.5 |
|   8 | codex  |        7 |   1 |       31 |  11 |   6 |       39.8 |    8.8 |    13.2% | $0.42 |    $0.09 |     2.0 |
|   9 | codex  |        9 |   0 |       31 |   7 |   9 |       33.4 |    2.4 |     6.5% | $0.45 |    $0.10 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       11 |       11.1 |    0.1 |     0.8% |       – |
| all sources | Chao2     |        10 |       31 |        9.0 |    2.5 |     6.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Restoring a trial can bring back deleted entries in a map preference.                 | packages/labkit/src/config/path.ts (fillConfigDefaults); packages/labkit/src/state/hydrate.ts |     1 |     3 | medium   |
| D2  | Copying a sparse default array turns its holes into entries                           | packages/labkit/src/config/path.ts:51 (copyTree)                                              |     2 |     4 | low      |
| D3  | Filling defaults overflows on a circular record                                       | packages/labkit/src/config/path.ts:87 (fillConfigDefaults)                                    |     2 |     3 | low      |
| D4  | Config schema lookup cannot reach object fields under a section                       | packages/labkit/src/config/path.ts:99 (schemaNodeAt)                                          |     2 |     4 | medium   |
| D5  | Inferred labels miss camel-case boundaries next to accented letters                   | packages/labkit/src/config/rules.ts:8 (titleCase)                                             |     2 |     4 | low      |
| D6  | The rail evaluates enable predicates inside hidden groups                             | packages/labkit/src/config/railConditions.ts:47 (withFunctions)                               |     2 |     3 | medium   |
| D7  | An alias over another schema loses its target's disabled state in the rail verdict    | packages/labkit/src/config/railConditions.ts:141 (configVerdict)                              |     2 |     4 | medium   |
| D8  | Section wrapping leaves aliases pointing at their former paths                        | packages/labkit/src/config/sectionTree.ts:183 (sectionTree)                                   |     2 |     4 | medium   |
| D9  | Hiding an earlier section changes the selected section's slug                         | packages/labkit/src/config/sectionTree.ts:190 (sectionTree)                                   |     2 |     4 | medium   |
| D10 | A config action in the rail receives neither the config nor its writer                | packages/labkit/src/config/railConditions.ts:153 (configVerdict)                              |     2 |     2 | medium   |
| D11 | Dynamic numeric bounds read the wrong value tree in the rail                          | packages/labkit/src/config/railConditions.ts:153 (configVerdict)                              |     2 |     1 | medium   |
| D12 | Section wrapping breaks split-value selector lookup                                   | packages/labkit/src/config/sectionTree.ts:183 (sectionTree)                                   |     2 |     4 | medium   |
| D13 | A lab rule enables alpha for an explicitly opaque color parameter.                    | packages/labkit/src/config/params.ts:46 (leafFor)                                             |     3 |     2 | low      |
| D14 | Numbered subsection titles can move their rows ahead of preceding controls.           | packages/labkit/src/config/sectionTree.ts:125 (prune)                                         |     3 |     2 | low      |
| D15 | Param keys containing dots compile into unreachable controls                          | packages/labkit/src/config/params.ts:55 (shapeFor)                                            |     4 |     1 | low      |
| D16 | Filling defaults replaces an explicitly stored Auto value for an object               | packages/labkit/src/config/path.ts:84 (fillConfigDefaults)                                    |     4 |     1 | low      |
| D17 | Group-relative action state passes validation but reads from the root                 | packages/labkit/src/config/resolve.ts:83 (resolveConfigSchema)                                |     4 |     1 | medium   |
| D18 | Sectioned groups lose their rail entries                                              | packages/labkit/src/config/sectionTree.ts:184 (sectionTree)                                   |     4 |     2 | medium   |
| D19 | Rail conditions cannot read a concrete list entry                                     | packages/labkit/src/config/railConditions.ts:140 (configVerdict)                              |     4 |     1 | medium   |
| D20 | Config rules skip the inferred item of a list.                                        | packages/labkit/src/config/resolve.ts:186 (resolveEntry)                                      |     5 |     1 | medium   |
| D21 | An empty root key is accepted but addresses the entire config                         | packages/labkit/src/config/resolve.ts:119 (resolveShape)                                      |     6 |     4 | medium   |
| D22 | Rule-supplied item processing can recurse indefinitely on a path-based rule           | packages/labkit/src/config/rules.ts:100 (ruledItem)                                           |     6 |     4 | medium   |
| D23 | A conditional field in a list union can become editable in the rail                   | packages/labkit/src/config/railConditions.ts:65 (settled)                                     |     6 |     3 | medium   |
| D24 | Bounds on compound fields still read config paths after sectioning                    | packages/labkit/src/config/railAddresses.ts:105 (addressRail)                                 |     6 |     4 | medium   |
| D25 | A bound loses its dependency when the dependency has no rail row                      | packages/labkit/src/config/railAddresses.ts:84 (railLeaf)                                     |     6 |     2 | medium   |
| D26 | Rail conversion drops the schema's admitted selectors                                 | packages/labkit/src/config/sectionTree.ts:239 (sectionTree)                                   |     6 |     4 | medium   |
| D27 | Filling defaults corrupts a stored scoped object                                      | packages/labkit/src/config/path.ts:150 (fillsWithin)                                          |     6 |     2 | high     |
| D28 | An alias loses its target when the target is hidden from the rail                     | packages/labkit/src/config/sectionTree.ts:228 (sectionTree)                                   |     6 |     2 | medium   |
| D29 | A rail section can take the path of an admitted selector                              | packages/labkit/src/config/sectionTree.ts:196 (sectionTree)                                   |     6 |     2 | medium   |
| D30 | A nested split in a declared override keeps the old selector path after sectioning    | packages/labkit/src/config/railAddresses.ts:67 (railLeaf)                                     |     7 |     1 | medium   |
| D31 | Union variant gates still read the original config paths in the rail after sectioning | packages/labkit/src/config/railConditions.ts:109 (settleInside)                               |     8 |     2 | medium   |
