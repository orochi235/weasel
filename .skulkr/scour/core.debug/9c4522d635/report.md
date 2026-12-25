# core.debug: saturation

Repeated blind reviews of the area `core.debug` (12 files, 1003 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report core.debug` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.21 |    $0.18 |     0.2 |
|   3 | codex  |        5 |   5 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.32 |    $0.10 |     1.4 |
|   4 | codex  |        5 |   3 |       10 |   8 |   2 |       22.0 |   12.0 |    57.1% | $0.29 |    $0.10 |     1.0 |
|   5 | codex  |        9 |   4 |       14 |   9 |   3 |       24.8 |   10.8 |    36.7% | $0.40 |    $0.10 |     1.9 |
|   6 | codex  |        6 |   0 |       14 |   7 |   3 |       20.8 |    6.8 |    22.1% | $0.31 |    $0.12 |     1.2 |
|   7 | codex  |        7 |   2 |       16 |   7 |   4 |       21.3 |    5.3 |    17.3% | $0.32 |    $0.13 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       16.5 |    2.5 |    11.2% |       – |
| all sources | Chao2     |         7 |       16 |        7.0 |    5.3 |    17.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Overlay dispatches only rect, circle and polygon hitboxes, so a recorded path hit shape draws nothing                         | packages/core/src/debug/createDebugOverlayLayer.ts:187                          |     1 |     1 | low      |
| D2  | Viewport debug readout formats zoom from the X scale only, so a Y-only zoom reads as 1.000 with unchanged before/after values | packages/core/src/debug/createDebugOverlayLayer.ts:336                          |     2 |     1 | low      |
| D3  | The FPS panel covers the layer list when both features are enabled                                                            | packages/core/src/debug/overlayPanels.ts:84 (emitFramePanel)                    |     3 |     5 | medium   |
| D4  | ID reads on tiled canvases count as visible repaints in the FPS panel                                                         | packages/core/src/debug/createDebugOverlayLayer.ts:47 (createDebugOverlayLayer) |     3 |     2 | medium   |
| D5  | The debug font remains explicitly registered after the last overlay is gone                                                   | packages/core/src/debug/overlayPanels.ts:22 (debugText)                         |     3 |     4 | low      |
| D6  | The debug override hook promises the input type after changing the value                                                      | packages/core/src/debug/override.ts:26 (useDebugOverride)                       |     3 |     4 | low      |
| D7  | The previous viewport outline changes size when the canvas is resized                                                         | packages/core/src/debug/createDebugOverlayLayer.ts:318 (emitViewport)           |     3 |     2 | low      |
| D8  | Mutating a highlight list leaves bounds filtering on the previous IDs                                                         | packages/core/src/debug/createDebugSink.ts:32 (isHighlighted)                   |     4 |     3 | low      |
| D9  | The FPS panel cannot show a repaint rate of one frame per second or slower                                                    | packages/core/src/debug/createDebugOverlayLayer.ts:51 (createDebugOverlayLayer) |     4 |     2 | low      |
| D10 | Inspector overrides stay on an old URL configuration after navigation                                                         | packages/core/src/debug/override.ts:26 (useDebugOverride)                       |     4 |     1 | low      |
| D11 | A long layer label makes the start of the layer panel disappear                                                               | packages/core/src/debug/overlayPanels.ts:95 (emitLayersPanel)                   |     5 |     3 | medium   |
| D12 | Cached scene layers lose their per-node diagnostics after the first paint                                                     | packages/core/src/debug/useDebugSink.ts:85 (beginDebugFrame)                    |     5 |     1 | medium   |
| D13 | A synchronous paint during commit can use the previous highlight                                                              | packages/core/src/debug/useDebugSink.ts:50 (useDebugSink)                       |     5 |     1 | low      |
| D14 | Toggling an unrelated diagnostic erases the last viewport gesture                                                             | packages/core/src/debug/useDebugSink.ts:38 (useDebugSink)                       |     5 |     2 | low      |
| D15 | A registered layer can paint over the debug overlay                                                                           | packages/core/src/debug/createDebugOverlayLayer.ts:42 (createDebugOverlayLayer) |     7 |     1 | medium   |
| D16 | Hitboxes reported by input actions between paints are cleared at frame start, before the overlay draws them                   | packages/core/src/debug/useDebugSink.ts:85 (beginDebugFrame)                    |     7 |     1 | medium   |
