# apps.draw.src.part2_4: saturation

Repeated blind reviews of the area `apps.draw.src.part2_4` (5 files, 901 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.60. `skulkr scour report apps.draw.src.part2_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.79 |    $0.39 |     1.6 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.72 |    $0.38 |     1.7 |
|   3 | claude |        1 |   1 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $0.68 |    $0.44 |     1.7 |
|   4 | claude |        2 |   2 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $1.31 |    $0.50 |     3.7 |
|   5 | claude |        4 |   2 |        9 |   6 |   3 |       13.8 |    4.8 |    40.0% | $0.86 |    $0.48 |     2.3 |
|   6 | claude |        2 |   1 |       10 |   6 |   4 |       13.8 |    3.8 |    33.8% | $1.25 |    $0.56 |     3.8 |
|   7 | claude |        3 |   0 |       10 |   5 |   3 |       13.6 |    3.6 |    24.5% | $1.13 |    $0.67 |     3.5 |
|   8 | claude |        1 |   0 |       10 |   5 |   3 |       13.6 |    3.6 |    23.7% | $0.82 |    $0.76 |     2.1 |
|   9 | codex  |        0 |   0 |       10 |   5 |   3 |       13.7 |    3.7 |    24.2% | $0.22 |    $0.78 |     0.1 |
|  10 | codex  |        0 |   0 |       10 |   5 |   3 |       13.8 |    3.8 |    24.5% | $0.21 |    $0.80 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        0 |        0.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         8 |       10 |       13.6 |    3.6 |    23.7% |       – |
| all sources    | Chao2     |        11 |       10 |       10.0 |    3.8 |    24.8% |       – |
| claude × codex | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                                                           | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Import keeps its own copy of core's path-effect kind list, so an effect of any kind added later reopens as dead paths                                                           | apps/draw/src/svgEffects.ts:27 (EFFECT_KINDS / decodeEffectAttrs)                                               |     1 |      1 |     0 | low      |
| D2  | SVG import's default black fill is defined twice, as `solid('#000000')` and `DEFAULT_IMPORT_FILL`                                                                               | apps/draw/src/svgImport.ts:28 (leafOfObj), apps/draw/src/svgInterop.ts:418 (DEFAULT_IMPORT_FILL)                |     1 |      4 |     0 | low      |
| D3  | Export decides layer visibility itself instead of asking core's node gates                                                                                                      | apps/draw/src/svgExport.ts:181 (sceneSourceOf)                                                                  |     2 |      1 |     0 | low      |
| D4  | Imported wd:params-* values are not checked for range or integer-ness                                                                                                           | apps/draw/src/svgInterop.ts:162 (decodePathToolAndParams)                                                       |     2 |      1 |     0 | low      |
| D5  | Copy-as-SVG discards every export warning, including a failed paint or font load, so the user is never told                                                                     | apps/draw/src/svgExport.ts:281 (selectionToSvgString)                                                           |     3 |      3 |     0 | low      |
| D6  | Export drops per-anchor vertex colors without reporting a warning to onWarn                                                                                                     | apps/draw/src/svgInterop.ts:349 (sceneToSvgNodes, leaf hook); apps/draw/src/svgExport.ts:247 (sceneToSvgString) |     4 |      2 |     0 | medium   |
| D7  | A zero-radius corner spec on a rectangle is lost when the file is reopened                                                                                                      | apps/draw/src/svgCorners.ts:27 (cornerAttrs) / :56 (pathWithCorners)                                            |     4 |      2 |     0 | low      |
| D8  | A rotated path with a document-space gradient or pattern exports with its paint rotated along with the element                                                                  | apps/draw/src/svgInterop.ts:205 (objToSvgNode)                                                                  |     5 |      1 |     0 | medium   |
| D9  | A wd:corners entry with a huge index makes parsing allocate without bound                                                                                                       | apps/draw/src/svgCorners.ts:40 (parseCorners)                                                                   |     5 |      2 |     0 | low      |
| D10 | A text with overflow 'clip' and no background exports its wd: attributes on a plain clip group, so it reopens as a clipped group around a new text instead of the original text | apps/draw/src/svgInterop.ts:183 (objToSvgNode)                                                                  |     6 |      1 |     0 | medium   |
