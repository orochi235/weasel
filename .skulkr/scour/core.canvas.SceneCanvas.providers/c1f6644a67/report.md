# core.canvas.SceneCanvas.providers: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.providers` (17 files, 1105 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.58. `skulkr scour report core.canvas.SceneCanvas.providers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.03 |    $0.51 |     1.9 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.74 |    $0.44 |     1.7 |
|   3 | claude |        1 |   1 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.86 |    $0.52 |     1.8 |
|   4 | claude |        1 |   0 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.72 |    $0.67 |     1.6 |
|   5 | claude |        2 |   1 |        6 |   4 |   2 |        9.2 |    3.2 |    40.0% | $1.19 |    $0.76 |     2.6 |
|   6 | claude |        1 |   0 |        6 |   4 |   1 |        8.5 |    2.5 |    40.4% | $0.67 |    $0.87 |     1.5 |
|   7 | claude |        1 |   0 |        6 |   4 |   1 |        8.6 |    2.6 |    36.9% | $0.81 |    $1.00 |     1.9 |
|   8 | claude |        0 |   0 |        6 |   4 |   1 |        8.6 |    2.6 |    37.3% | $0.87 |    $1.15 |     2.3 |
|   9 | claude |        1 |   0 |        6 |   4 |   1 |        8.7 |    2.7 |    34.2% | $0.58 |    $1.24 |     1.0 |
|  10 | claude |        1 |   0 |        6 |   3 |   2 |        8.0 |    2.0 |    21.8% | $1.22 |    $1.45 |     1.5 |
|  11 | codex  |        1 |   1 |        7 |   4 |   2 |       10.6 |    3.6 |    28.0% | $0.22 |    $1.27 |     0.1 |
|  12 | codex  |        1 |   0 |        7 |   3 |   3 |        8.4 |    1.4 |    18.1% | $0.14 |    $1.29 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         1 |        1 |          – |      – |        – |       – |
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |        34 |       13 |       12.0 |   10.4 |    31.3% |       – |
| claude × codex | Chapman   |         – |        7 |       13.0 |    6.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                                                                                                                         | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Changing a dashed stroke's width turns its Style to "Custom" and leaves the dashes at the old width's lengths                                                              | packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:41 (strokeDashEncoding), :172 (STROKE_LEAF `width` / `dash` leaves)                                             |     1 |      2 |     0 | medium   |
| D2  | Picking a different marker drops the marker's `size`                                                                                                                       | packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:62 (markerEncoding.write)                                                                                       |     1 |      1 |     0 | low      |
| D3  | inferredNodeProperties gives a plain group the shape schema, so its Fill and Stroke editors paint nothing                                                                  | packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:296 (inferredNodeProperties / shapeEntry)                                                                       |     2 |      2 |     0 | medium   |
| D4  | A view id that already ends in #<n> collides with the key generated for a repeated id                                                                                      | packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:7 (keysFor)                                                                                                      |     2 |      5 |     0 | low      |
| D5  | A throwing frame hook is reported again each time its contribution rebuilds the hook, not once per contribution and phase                                                  | packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:34 (runContributionFrameHooks)                                                                                 |     3 |      1 |     0 | low      |
| D6  | defaultNodeRouting and defaultNodeProperties are keyed by shape-tool ids rather than node kinds, so they have an entry for `lasso` and none for `image`, `pen` or `pencil` | packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts:31 (defaultNodeRouting), packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:285 (defaultNodeProperties) |     5 |      1 |     0 | low      |
| D7  | A callback reused in a new phase on an idle canvas requests no initial frame, so the new phase waits for an unrelated redraw                                               | packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:74 (useContributionFrameHooks)                                                                                 |    11 |      0 |     2 | low      |
| D8  | describePresets attributes an included preset to the including package instead of the package that ships it                                                                | packages/core/src/canvas/SceneCanvas/describePresets.ts:37 (visit)                                                                                                            |     – |      0 |     0 | –        |
| D9  | DevHuds.toWorld keeps the previous view id when the canvas api is missing                                                                                                  | packages/core/src/canvas/SceneCanvas/DevHuds.tsx:47 (toWorld)                                                                                                                 |     – |      0 |     0 | –        |
| D10 | describePresets silently drops a second, different preset sharing an id, where the canvas throws                                                                           | packages/core/src/canvas/SceneCanvas/describePresets.ts:31 (describePresets)                                                                                                  |     – |      0 |     0 | –        |
| D11 | A frame hook shared by two contributions has its second failure swallowed silently                                                                                         | packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts:31 (runContributionFrameHooks)                                                                                 |     – |      0 |     0 | –        |
| D12 | isAtom reports a preset whose selectionChrome is a class instance as a bundle                                                                                              | packages/core/src/canvas/SceneCanvas/describePresets.ts:20 (filled / isAtom)                                                                                                  |     – |      0 |     0 | –        |
| D13 | Two contributions declaring a view or marker with the same id collide on one React key                                                                                     | packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx:16 (SurfaceDeclarations)                                                                                         |     – |      0 |     0 | –        |
