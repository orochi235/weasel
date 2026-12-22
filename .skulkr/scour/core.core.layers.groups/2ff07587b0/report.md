# core.core.layers.groups: saturation

Repeated blind reviews of the area `core.core.layers.groups` (9 files, 721 lines) at the frozen commit
`2ff07587b0`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report core.core.layers.groups` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | codex  |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.27 |    $0.10 |     0.2 |
|   3 | codex  |        7 |   7 |       12 |  12 |   0 |       56.0 |   44.0 |    91.7% | $0.40 |    $0.07 |     1.2 |
|   4 | codex  |        5 |   1 |       13 |   9 |   4 |       20.6 |    7.6 |    40.8% | $0.38 |    $0.10 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       12 |       17.3 |    5.3 |    33.3% |       – |
| all sources | Chao2     |         9 |       16 |        4.0 |    8.9 |    38.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | gateLayer calls the wrapped layer's deps/hitTest detached from their receiver, so a class-based layer that reads this throws and disappears or fails hit-testing         | packages/core/src/core/layers/gateLayer.ts:27 (gateLayer)              |     1 |     1 | low      |
| D2  | Hiding a gated tiled layer without its own deps leaves cached tiles visible while hit testing is disabled                                                                | packages/core/src/core/layers/gateLayer.ts:20                          |     – |     0 | medium   |
| D3  | Composed redraw source leaks earlier listeners when a later subscribe throws, and skips later unsubscribes when an earlier one throws                                    | packages/core/src/core/layers/redrawSource.ts:14                       |     – |     0 | low      |
| D4  | A screen-space layer with `tiles` reports an error on every frame when a tile host is present, yet draws normally without one                                            | packages/core/src/core/layers/render.ts:282 (drawTiledLayer)           |     – |     0 | low      |
| D5  | Tiling a world-space layer whose draw contains a nested destination-out group changes its blend: pixels of earlier layers erased when drawn live stay visible when tiled | packages/core/src/core/layers/render.ts:289 (drawTiledLayer)           |     2 |     1 | medium   |
| D6  | An empty destination-in LayerGroup mask emits no composite, so earlier layers become fully visible instead of being cleared                                              | packages/core/src/core/layers/render.ts:240 (drawLayers)               |     2 |     1 | medium   |
| D7  | With nested gates around a tiled layer, closing the inner gate leaves baked tiles visible while hit testing rejects input                                                | packages/core/src/core/layers/gateLayer.ts:32 (gateLayer)              |     2 |     1 | medium   |
| D8  | A visibility predicate that throws on a gated tiled layer escapes the per-layer error handling and can abort the whole canvas paint                                      | packages/core/src/core/layers/gateLayer.ts:33 (gateLayer tiles getter) |     2 |     1 | medium   |
| D9  | Gating a class-based layer drops or misbinds its effects method                                                                                                          | packages/core/src/core/layers/gateLayer.ts:23 (gateLayer)              |     3 |     2 | medium   |
| D10 | Raster and embedded layer stacks draw layers that are hidden by default                                                                                                  | packages/core/src/core/layers/layerStack.ts:26 (layerStackCommands)    |     3 |     1 | medium   |
| D11 | Tiled layers resolve the same effects callback twice on a live frame                                                                                                     | packages/core/src/core/layers/render.ts:303 (drawTiledLayer)           |     3 |     2 | medium   |
| D12 | Re-enabling layer memoization can revive cached commands older than the last live draw                                                                                   | packages/core/src/core/layers/render.ts:386 (layerCommands)            |     3 |     2 | medium   |
| D13 | Layer effects methods are called without their receiver during rendering, so a class-based layer's effects lose this                                                     | packages/core/src/core/layers/render.ts:361 (drawLayerOnce)            |     3 |     1 | medium   |
| D14 | A layer group explicitly set to source-over can let a member erase layers below the group                                                                                | packages/core/src/core/layers/layerGroup.ts:135 (wrapGroup)            |     3 |     1 | medium   |
| D15 | A group member omitted from the explicit order suppresses the missing-member warning                                                                                     | packages/core/src/core/layers/render.ts:225 (drawLayers)               |     3 |     2 | low      |
| D16 | Standalone layer drawing silently accepts a screen-space layer with tiles, which is unsupported, instead of reporting it                                                 | packages/core/src/core/layers/render.ts:339 (drawOneLayer)             |     4 |     1 | low      |
