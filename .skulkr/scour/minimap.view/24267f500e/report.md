# minimap.view: saturation

Repeated blind reviews of the area `minimap.view` (6 files, 459 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (4.0%). The next defect should cost about $0.60. `skulkr scour report minimap.view` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        7 |   6 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.26 |    $0.03 |     1.8 |
|   3 | codex  |        8 |   2 |       10 |   3 |   6 |       10.5 |    0.5 |     5.6% | $0.27 |    $0.05 |     1.8 |
|   4 | codex  |        5 |   0 |       10 |   2 |   3 |       10.5 |    0.5 |     4.2% | $0.24 |    $0.08 |     1.5 |
|   5 | codex  |        5 |   1 |       11 |   2 |   3 |       11.5 |    0.5 |     3.8% | $0.27 |    $0.10 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       11 |       11.6 |    0.6 |     4.0% |       – |
| all sources | Chao2     |         6 |       11 |        5.0 |    0.6 |     4.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Indicator dash lengths are converted using only the x scale, distorting vertical dashes under nonuniform custom fits | packages/minimap/src/minimapMath.ts:155                           |     2 |     4 | medium   |
| D2  | An unrelated minimap render can discard pending camera movement.                                                     | packages/minimap/src/useMinimapInput.ts:42                        |     1 |     4 | medium   |
| D3  | Consumed operands expand the minimap fit beyond the visible result.                                                  | packages/minimap/src/minimapMath.ts:85 (sceneLeafBounds)          |     2 |     4 | medium   |
| D4  | A stretched minimap distorts the indicator's CSS-pixel stroke width.                                                 | packages/minimap/src/minimapMath.ts:155 (computeIndicatorCommand) |     2 |     4 | medium   |
| D5  | The browser can take over touch drags and pinches on a detached minimap.                                             | packages/minimap/src/useMinimapInput.ts:90 (useMinimapInput)      |     2 |     3 | medium   |
| D6  | The deep property-test override accepts an infinite run count.                                                       | packages/minimap/src/pbt.fixture.ts:6 (runs)                      |     2 |     3 | low      |
| D7  | Resizing the detached minimap with CSS offsets pointer navigation.                                                   | packages/minimap/src/useMinimapInput.ts:86 (useMinimapInput)      |     2 |     2 | medium   |
| D8  | A fitted parallax layer can paint outside the minimap.                                                               | packages/minimap/src/minimapMath.ts:128 (computeFitView)          |     2 |     2 | medium   |
| D9  | The CrosshairRect documentation names fields that the helper never returns.                                          | packages/minimap/src/layers.ts:51 (CrosshairRect)                 |     3 |     1 | low      |
| D10 | A layer can stop painting while its bounds still contribute to the cached minimap fit.                               | packages/minimap/src/useFitView.ts:21 (useFitView)                |     3 |     2 | low      |
| D11 | Editing the fitted camera returned for an empty scene changes future fits.                                           | packages/minimap/src/minimapMath.ts:129 (computeFitView)          |     5 |     1 | low      |
