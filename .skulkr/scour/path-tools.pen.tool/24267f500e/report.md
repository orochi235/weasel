# path-tools.pen.tool: saturation

Repeated blind reviews of the area `path-tools.pen.tool` (5 files, 562 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.39. `skulkr scour report path-tools.pen.tool` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.43 |    $0.04 |     2.8 |
|   3 | codex  |        8 |   2 |       12 |   6 |   5 |       14.4 |    2.4 |    17.2% | $0.23 |    $0.06 |     1.5 |
|   4 | codex  |       10 |   0 |       12 |   1 |   6 |       12.1 |    0.1 |     0.7% | $0.29 |    $0.08 |     2.0 |
|   5 | codex  |       10 |   2 |       14 |   3 |   2 |       15.8 |    1.8 |     5.8% | $0.35 |    $0.09 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       15.9 |    1.9 |     6.1% |       – |
| all sources | Chao2     |         6 |       14 |        5.0 |    1.9 |     6.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | The Pen preview can show the draft closing while the click places the anchor on an existing path. | packages/path-tools/src/pen/penTrail.ts:30                         |     1 |     5 | medium   |
| D2  | Updating pen options discards an in-progress path                                                 | packages/path-tools/src/pen/usePenTool.ts:160 (usePenTool)         |     2 |     4 | medium   |
| D3  | Mod-click cannot fall through to anchor placement                                                 | packages/path-tools/src/pen/usePenTool.ts:170 (usePenTool)         |     2 |     4 | medium   |
| D4  | Equidistant endpoints favor the path behind                                                       | packages/path-tools/src/pen/penTargets.ts:61 (pathsNear)           |     2 |     3 | medium   |
| D5  | Endpoint tests compare parallax paths in the wrong coordinate frame                               | packages/path-tools/src/pen/penTargets.ts:39 (openEndNear)         |     2 |     3 | medium   |
| D6  | The harness cannot continue a path it just inserted                                               | packages/path-tools/src/pen/testing/penHarness.ts:134 (setup)      |     2 |     4 | low      |
| D7  | Scene-backed snap sources in the harness see deleted paths                                        | packages/path-tools/src/pen/testing/penHarness.ts:142 (setup)      |     2 |     2 | low      |
| D8  | Endpoint picking excludes hits exactly on the advertised radius                                   | packages/path-tools/src/pen/penTargets.ts:60 (pathsNear)           |     2 |     3 | low      |
| D9  | Close hints use the zoom of the last press after the pointer changes views                        | packages/path-tools/src/pen/penTrail.ts:34 (createPenTrail)        |     2 |     3 | medium   |
| D10 | Starting a handle drag clears its first snap marks                                                | packages/path-tools/src/pen/penTrail.ts:27 (createPenTrail)        |     2 |     3 | low      |
| D11 | The pen keeps listening to pointer moves between compound subpaths.                               | packages/path-tools/src/pen/penTrail.ts:24 (createPenTrail)        |     3 |     1 | low      |
| D12 | Changing the close hit radius leaves the close hint stale while the pointer is stationary.        | packages/path-tools/src/pen/usePenTool.ts:122 (usePenTool)         |     3 |     2 | low      |
| D13 | The harness supplies dependencies during drag callbacks that the dispatcher leaves empty.         | packages/path-tools/src/pen/testing/penHarness.ts:199 (setup.drag) |     5 |     1 | medium   |
| D14 | The inactive pen retains the previous action's scene dependencies.                                | packages/path-tools/src/pen/penTrail.ts:46 (createPenTrail.stop)   |     5 |     1 | low      |
