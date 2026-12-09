# core.core.layers.groups: saturation

Repeated blind reviews of the area `core.core.layers.groups` (8 files, 721 lines) at the frozen commit
`2ff07587b0`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.58). `skulkr scour report core.core.layers.groups` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |         4 |        2 |        2.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         6 |        4 |        1.0 |    0.4 |    23.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | gateLayer calls the wrapped layer's deps/hitTest detached from their receiver, so a class-based layer that reads this throws and disappears or fails hit-testing | packages/core/src/core/layers/gateLayer.ts:27 (gateLayer)    |     1 |     1 | low      |
| D2  | Hiding a gated tiled layer without its own deps leaves cached tiles visible while hit testing is disabled                                                        | packages/core/src/core/layers/gateLayer.ts:20                |     – |     0 | medium   |
| D3  | Composed redraw source leaks earlier listeners when a later subscribe throws, and skips later unsubscribes when an earlier one throws                            | packages/core/src/core/layers/redrawSource.ts:14             |     – |     0 | low      |
| D4  | A screen-space layer with `tiles` reports an error on every frame when a tile host is present, yet draws normally without one                                    | packages/core/src/core/layers/render.ts:282 (drawTiledLayer) |     – |     0 | low      |
