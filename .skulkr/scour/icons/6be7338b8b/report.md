# icons: saturation

Repeated blind reviews of the area `icons` (15 files, 713 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.6%). The next defect should cost about $2.46. `skulkr scour report icons` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        4 |   3 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $1.32 |    $0.30 |     2.7 |
|   3 | claude |        2 |   1 |        6 |   5 |   0 |       12.7 |    6.7 |    50.0% | $1.09 |    $0.43 |     2.6 |
|   4 | claude |        1 |   0 |        6 |   4 |   1 |        8.3 |    2.3 |    38.1% | $0.93 |    $0.58 |     2.7 |
|   5 | claude |        1 |   1 |        7 |   5 |   1 |       11.0 |    4.0 |    45.5% | $0.78 |    $0.61 |     2.3 |
|   6 | claude |        1 |   0 |        7 |   5 |   0 |       15.3 |    8.3 |    41.3% | $0.99 |    $0.75 |     2.1 |
|   7 | claude |        4 |   2 |        9 |   6 |   1 |       15.4 |    6.4 |    37.9% | $0.76 |    $0.67 |     2.4 |
|   8 | claude |        2 |   1 |       10 |   6 |   2 |       17.9 |    7.9 |    32.2% | $0.78 |    $0.68 |     2.4 |
|   9 | claude |        2 |   1 |       11 |   7 |   2 |       21.9 |   10.9 |    34.4% | $0.68 |    $0.68 |     1.9 |
|  10 | claude |        2 |   0 |       11 |   5 |   4 |       13.8 |    2.8 |    20.2% | $0.78 |    $0.75 |     2.0 |
|  11 | claude |        2 |   1 |       12 |   6 |   4 |       16.1 |    4.1 |    23.0% | $1.09 |    $0.78 |     2.4 |
|  12 | claude |        1 |   0 |       12 |   5 |   5 |       14.3 |    2.3 |    17.6% | $0.79 |    $0.85 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |        11 |       11 |       12.5 |    1.5 |    14.5% |       – |
| all sources    | Chao2     |        12 |       12 |       14.3 |    2.3 |    17.6% |       – |
| codex × claude | Chapman   |         – |       12 |       17.0 |    5.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                                            | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Removing a variant during addTables' synchronous registry notice strands its glyphs and namespace claim                             | packages/icons/src/variants.ts:61 (addTables)                                                                    |     1 |     1 |      0 | medium   |
| D2  | Registry accepts namespace/names that toIconRef/toIconSpec reject, so registered refs fail to round-trip                            | packages/icons/src/registry.ts:82                                                                                |     1 |     1 |      5 | low      |
| D3  | Swapping a variant's loader while it is loading or after it has loaded keeps the old loader's tables, and the new loader never runs | packages/icons/src/variants.ts:44 (provide), packages/icons/src/variants.ts:56 (load)                            |     2 |     0 |      2 | low      |
| D4  | isGlyph accepts a glyph whose tags are not strings                                                                                  | packages/icons/src/registry.ts:53 (isGlyph)                                                                      |     2 |     0 |      1 | low      |
| D5  | When IconRegistryScope switches from joining a parent to owning its own registry, it renders one pass with an empty registry        | packages/icons/src/react/IconRegistryProvider.tsx:56 (IconRegistryScope / useOwnedRegistry)                      |     2 |     0 |      2 | low      |
| D6  | IconEntry.owner reports an override's source instead of the namespace's owner, so entries() and owner() disagree                    | packages/icons/src/registry.ts:121 (createIconRegistry → entries)                                                |     3 |     0 |      3 | low      |
| D7  | qualify and splitIconRef/toIconRef disagree on what counts as a qualified icon name                                                 | packages/icons/src/names.ts:11 (qualify)                                                                         |     5 |     0 |      2 | low      |
| D8  | markLayers' cut layer is not a filled silhouette for a mark part with an explicit fill="none"                                       | packages/icons/src/mark.ts:46 (markLayers)                                                                       |     7 |     0 |      1 | low      |
| D9  | entries() reports overridden: true for an override that has no table glyph under it                                                 | packages/icons/src/registry.ts:124 (createIconRegistry → entries)                                                |     7 |     0 |      2 | low      |
| D10 | markLayers' cut layer adds a second stroke-width to a mark part that already has one alongside stroke="none"                        | packages/icons/src/mark.ts:47 (markLayers)                                                                       |     8 |     0 |      1 | low      |
| D11 | A failed variant load retries itself whenever the provider re-rendered during the load, which inline variants objects make routine  | packages/icons/src/variants.ts:73 (createVariants → load), with packages/icons/src/react/useIconVariant.ts:18–22 |     9 |     0 |      1 | low      |
| D12 | override accepts an unqualified ref that add would refuse, so the override is listed but never resolves                             | packages/icons/src/registry.ts:122 (createIconRegistry → override)                                               |    11 |     0 |      2 | low      |
