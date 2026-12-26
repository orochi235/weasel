# icons: saturation

Repeated blind reviews of the area `icons` (16 files, 713 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report icons` rewrites this file from the ledger.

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
|  13 | codex  |        1 |   1 |       13 |   6 |   5 |       16.3 |    3.3 |    21.1% | $0.15 |    $0.79 |     0.2 |
|  14 | codex  |        5 |   4 |       17 |   9 |   6 |       23.3 |    6.3 |    27.2% | $0.27 |    $0.62 |     1.1 |
|  15 | codex  |        4 |   2 |       19 |  10 |   6 |       26.8 |    7.8 |    27.1% | $0.27 |    $0.57 |     1.0 |
|  16 | codex  |        4 |   1 |       20 |   9 |   7 |       25.4 |    5.4 |    21.5% | $0.26 |    $0.56 |     0.9 |
|  17 | codex  |        4 |   0 |       20 |   8 |   7 |       24.3 |    4.3 |    17.2% | $0.24 |    $0.57 |     0.9 |
|  18 | codex  |        4 |   2 |       22 |   9 |   8 |       26.8 |    4.8 |    17.7% | $0.26 |    $0.53 |     0.9 |
|  19 | codex  |        5 |   5 |       27 |  14 |   8 |       38.6 |   11.6 |    25.8% | $0.32 |    $0.44 |     1.9 |
|  20 | codex  |        7 |   2 |       29 |  11 |  13 |       33.4 |    4.4 |    16.9% | $0.33 |    $0.42 |     2.1 |
|  21 | codex  |        6 |   1 |       30 |  11 |  10 |       35.8 |    5.8 |    15.8% | $0.35 |    $0.42 |     2.3 |
|  22 | codex  |        6 |   3 |       33 |  13 |  11 |       40.3 |    7.3 |    17.2% | $0.37 |    $0.39 |     2.2 |
|  23 | codex  |        7 |   2 |       35 |  14 |  10 |       44.4 |    9.4 |    16.9% | $0.40 |    $0.38 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       14 |       22.4 |    8.4 |    20.4% |       – |
| all sources    | Chao2     |        23 |       35 |       23.0 |   72.0 |    67.3% |       – |
| codex × claude | Chapman   |         – |       35 |      107.0 |   72.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                                                                            | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Removing a variant during addTables' synchronous registry notice strands its glyphs and namespace claim                                                                                             | packages/icons/src/variants.ts:61 (addTables)                                                                    |     1 |     1 |      0 | medium   |
| D2  | Registry accepts namespace/names that toIconRef/toIconSpec reject, so registered refs fail to round-trip                                                                                            | packages/icons/src/registry.ts:82                                                                                |     1 |     1 |      5 | low      |
| D3  | Swapping a variant's loader while it is loading or after it has loaded keeps the old loader's tables, and the new loader never runs                                                                 | packages/icons/src/variants.ts:44 (provide), packages/icons/src/variants.ts:56 (load)                            |     2 |     0 |      2 | low      |
| D4  | isGlyph accepts a glyph whose tags are not strings                                                                                                                                                  | packages/icons/src/registry.ts:53 (isGlyph)                                                                      |     2 |     0 |      1 | low      |
| D5  | When IconRegistryScope switches from joining a parent to owning its own registry, it renders one pass with an empty registry                                                                        | packages/icons/src/react/IconRegistryProvider.tsx:56 (IconRegistryScope / useOwnedRegistry)                      |     2 |     0 |      2 | low      |
| D6  | IconEntry.owner reports an override's source instead of the namespace's owner, so entries() and owner() disagree                                                                                    | packages/icons/src/registry.ts:121 (createIconRegistry → entries)                                                |     3 |     0 |      3 | low      |
| D7  | qualify and splitIconRef/toIconRef disagree on what counts as a qualified icon name                                                                                                                 | packages/icons/src/names.ts:11 (qualify)                                                                         |     5 |     0 |      2 | low      |
| D8  | markLayers' cut layer is not a filled silhouette for a mark part with an explicit fill="none"                                                                                                       | packages/icons/src/mark.ts:46 (markLayers)                                                                       |     7 |     0 |      1 | low      |
| D9  | entries() reports overridden: true for an override that has no table glyph under it                                                                                                                 | packages/icons/src/registry.ts:124 (createIconRegistry → entries)                                                |     7 |     0 |      2 | low      |
| D10 | markLayers' cut layer adds a second stroke-width to a mark part that already has one alongside stroke="none"                                                                                        | packages/icons/src/mark.ts:47 (markLayers)                                                                       |     8 |     0 |      1 | low      |
| D11 | A failed variant load retries itself whenever the provider re-rendered during the load, which inline variants objects make routine                                                                  | packages/icons/src/variants.ts:73 (createVariants → load), with packages/icons/src/react/useIconVariant.ts:18–22 |     9 |     1 |      1 | low      |
| D12 | override accepts an unqualified ref that add would refuse, so the override is listed but never resolves                                                                                             | packages/icons/src/registry.ts:122 (createIconRegistry → override)                                               |    11 |     0 |      2 | low      |
| D13 | markLayers' silhouette rewrite matches only double-quoted attribute spellings, so a glyph with single-quoted fill='none' or stroke='none' keeps its hollow fill or disabled stroke in the cut layer | packages/icons/src/mark.ts (markLayers)                                                                          |    13 |     4 |      0 | medium   |
| D14 | A nested scope that switches to an empty table list keeps using the parent registry                                                                                                                 | packages/icons/src/react/IconRegistryProvider.tsx:40 (useOwnedRegistry)                                          |    14 |     5 |      0 | medium   |
| D15 | The provider retains its original icon tables after they are replaced                                                                                                                               | packages/icons/src/react/IconRegistryProvider.tsx:22 (useOwnedRegistry)                                          |    14 |     2 |      0 | low      |
| D16 | A registry retains removed glyphs in memory through its cached entries                                                                                                                              | packages/icons/src/registry.ts:72 (createIconRegistry)                                                           |    14 |     1 |      0 | low      |
| D17 | Replacing variants exposes a partially applied loader set to subscribers                                                                                                                            | packages/icons/src/variants.ts:34 (provide)                                                                      |    14 |     3 |      0 | medium   |
| D18 | add accepts an empty table whose name can never qualify an icon, so it claims an unusable namespace                                                                                                 | packages/icons/src/registry.ts:89 (add)                                                                          |    15 |     2 |      0 | low      |
| D19 | A provide call nested inside another provide's replacement can leave loaders from both replacements installed                                                                                       | packages/icons/src/variants.ts:29 (provide)                                                                      |    15 |     2 |      0 | low      |
| D20 | A variant load started by a provider can finish after the provider unmounts and still register its glyphs                                                                                           | packages/icons/src/react/IconRegistryProvider.tsx:47 (useOwnedRegistry)                                          |    16 |     1 |      0 | low      |
| D21 | Removing a variant before its loader starts still invokes the loader                                                                                                                                | packages/icons/src/variants.ts:59 (load)                                                                         |    18 |     1 |      0 | low      |
| D22 | Invalid positive run counts select default coverage with a fresh seed                                                                                                                               | packages/icons/src/pbt.fixture.ts:9 (runs)                                                                       |    18 |     1 |      0 | low      |
| D23 | Smooth path commands (S/T) reflect the control point from a preceding curve of the wrong family                                                                                                     | packages/icons/src/markHull.ts:101 (pathPoints)                                                                  |    19 |     5 |      0 | medium   |
| D24 | A fallback cut keeps the mark's paint color in the luminance mask                                                                                                                                   | packages/icons/src/mark.ts:98 (outlineCut)                                                                       |    19 |     3 |      0 | medium   |
| D25 | Dropping a variant during its registration notice exposes an unknown variant whose tables are still live                                                                                            | packages/icons/src/variants.ts:71 (createVariants.load)                                                          |    19 |     4 |      0 | medium   |
| D26 | Replacing base tables and dropping a variant in the same update can throw a namespace conflict                                                                                                      | packages/icons/src/react/IconRegistryProvider.tsx:37 (useOwnedRegistry)                                          |    19 |     3 |      0 | medium   |
| D27 | A pen lift (moveto) with no following segment enlarges the mark cut                                                                                                                                 | packages/icons/src/markHull.ts:130 (pathPoints)                                                                  |    19 |     5 |      0 | low      |
| D28 | Inline CSS transforms on mark markup are ignored by the hull cut, so the mark is drawn in a different place from its cutout                                                                         | packages/icons/src/mark.ts:71 (hullCut)                                                                          |    20 |     1 |      0 | medium   |
| D29 | An explicit stroke width in the mark's markup defeats the clearance in the outline fallback cut                                                                                                     | packages/icons/src/mark.ts:97 (outlineCut)                                                                       |    20 |     3 |      0 | medium   |
| D30 | Invisible SVG geometry in a mark is counted in the hull, enlarging the mark's cut                                                                                                                   | packages/icons/src/mark.ts:79 (hullCut)                                                                          |    21 |     1 |      0 | low      |
| D31 | The fallback cut's clearance shrinks when the mark uses a scale transform, because the added stroke is scaled with it                                                                               | packages/icons/src/mark.ts:116 (markLayers)                                                                      |    22 |     1 |      0 | low      |
| D32 | The hull cut for a mark with mitered joins is computed as if the joins were round, so it does not account for the miter corners                                                                     | packages/icons/src/mark.ts:80 (hullCut)                                                                          |    22 |     2 |      0 | low      |
| D33 | Registry subscribers are notified of a variant's glyphs while the variant's status still reports loading                                                                                            | packages/icons/src/variants.ts:71 (createVariants)                                                               |    22 |     1 |      0 | low      |
| D34 | The hull cut extends past butt caps, clearing more than the mark's stroke covers at open ends                                                                                                       | packages/icons/src/mark.ts:81 (hullCut)                                                                          |    23 |     1 |      0 | low      |
| D35 | The outline fallback cut of a clipped mark is clipped too, so it cannot clear a band past the clip edge                                                                                             | packages/icons/src/mark.ts:91 (outlineCut)                                                                       |    23 |     1 |      0 | low      |
