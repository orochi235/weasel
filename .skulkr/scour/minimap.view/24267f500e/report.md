# minimap.view: saturation

Repeated blind reviews of the area `minimap.view` (7 files, 459 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.49, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.49. `skulkr scour report minimap.view` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        7 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.26 |    $0.04 |     1.8 |
|   3 | codex  |        8 |   2 |        9 |   3 |   6 |        9.5 |    0.5 |     6.7% | $0.27 |    $0.06 |     1.8 |
|   4 | codex  |        5 |   0 |        9 |   2 |   3 |        9.5 |    0.5 |     5.0% | $0.24 |    $0.09 |     1.5 |
|   5 | codex  |        5 |   1 |       10 |   2 |   3 |       10.5 |    0.5 |     4.4% | $0.27 |    $0.10 |     1.6 |
|   6 | codex  |        6 |   5 |       15 |   7 |   3 |       21.8 |    6.8 |    19.3% | $0.48 |    $0.10 |     2.3 |
|   7 | codex  |        3 |   1 |       16 |   6 |   5 |       19.1 |    3.1 |    13.8% | $0.41 |    $0.12 |     1.5 |
|   8 | codex  |        5 |   0 |       16 |   3 |   6 |       16.7 |    0.7 |     4.9% | $0.34 |    $0.14 |     1.3 |
|   9 | codex  |        3 |   0 |       16 |   3 |   5 |       16.8 |    0.8 |     5.0% | $0.33 |    $0.16 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |        6.2 |    0.2 |     2.7% |       – |
| all sources | Chao2     |        10 |       16 |        9.0 |    0.8 |     5.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Indicator dash lengths are converted using only the x scale, distorting vertical dashes under nonuniform custom fits | packages/minimap/src/minimapMath.ts:155                           |     2 |     4 | medium   |
| D2  | An unrelated minimap render can discard pending camera movement.                                                     | packages/minimap/src/useMinimapInput.ts:42                        |     1 |     5 | medium   |
| D3  | Consumed operands expand the minimap fit beyond the visible result.                                                  | packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)          |     2 |     4 | medium   |
| D4  | A stretched minimap distorts the indicator's CSS-pixel stroke width.                                                 | packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand) |     2 |     4 | medium   |
| D5  | The browser can take over touch drags and pinches on a detached minimap.                                             | packages/minimap/src/useMinimapInput.ts:90 (useMinimapInput)      |     2 |     3 | medium   |
| D6  | The deep property-test override accepts an infinite run count.                                                       | packages/minimap/src/pbt.fixture.ts:6 (runs)                      |     2 |     3 | low      |
| D7  | Resizing the detached minimap with CSS offsets pointer navigation.                                                   | packages/minimap/src/useMinimapInput.ts:86 (useMinimapInput)      |     2 |     2 | medium   |
| D8  | A fitted parallax layer can paint outside the minimap.                                                               | packages/minimap/src/minimapMath.ts:128 (computeFitView)          |     2 |     2 | medium   |
| D9  | The CrosshairRect documentation names fields that the helper never returns.                                          | packages/minimap/src/layers.ts:51 (CrosshairRect)                 |     3 |     1 | low      |
| D10 | A layer can stop painting while its bounds still contribute to the cached minimap fit.                               | packages/minimap/src/useFitView.ts:21 (useFitView)                |     3 |     2 | low      |
| D11 | Editing the fitted camera returned for an empty scene changes future fits.                                           | packages/minimap/src/minimapMath.ts:129 (computeFitView)          |     5 |     1 | low      |
| D12 | Live fit ignores path overrides on nodes without dependencies                                                        | packages/minimap/src/minimapMath.ts:96 (sceneLeafBounds)          |     6 |     4 | medium   |
| D13 | Document fit reads live geometry for derived paths                                                                   | packages/minimap/src/minimapMath.ts:92 (sceneLeafBounds)          |     6 |     4 | medium   |
| D14 | Callback fits stay stale when the scene's shown poses change                                                         | packages/minimap/src/useFitView.ts:28 (useFitView)                |     6 |     2 | medium   |
| D15 | Removing a detached marker leaves its drag writing to the old source                                                 | packages/minimap/src/useMinimapInput.ts:117 (useMinimapInput)     |     6 |     2 | low      |
| D16 | Fit measures derived paths before the renderer rotates them                                                          | packages/minimap/src/minimapMath.ts:97 (sceneLeafBounds)          |     6 |     3 | medium   |
| D17 | Live fit reads stored paint rather than live paint when deciding whether a group contributes its box                 | packages/minimap/src/minimapMath.ts:95 (sceneLeafBounds)          |     7 |     1 | low      |
