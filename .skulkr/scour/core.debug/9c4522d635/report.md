# core.debug: saturation

Repeated blind reviews of the area `core.debug` (12 files, 1003 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr ledger report core.debug` rewrites this file from the ledger.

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
|   8 | codex  |        4 |   4 |       20 |  11 |   4 |       33.2 |   13.2 |    26.2% | $0.42 |    $0.12 |     3.3 |
|   9 | codex  |        7 |   3 |       23 |  10 |   8 |       28.6 |    5.6 |    18.5% | $0.48 |    $0.13 |     3.1 |
|  10 | codex  |        7 |   3 |       26 |  12 |   6 |       36.8 |   10.8 |    20.8% | $0.40 |    $0.13 |     3.4 |
|  11 | codex  |        5 |   0 |       26 |  12 |   4 |       42.4 |   16.4 |    19.7% | $0.50 |    $0.15 |     3.6 |
|  12 | codex  |        6 |   1 |       27 |  12 |   5 |       40.2 |   13.2 |    17.7% | $0.47 |    $0.16 |     3.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       15.0 |    4.0 |    15.7% |       – |
| all sources | Chao2     |        12 |       27 |       12.0 |   13.2 |    17.7% |       – |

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
| D17 | Path hitboxes redraw rounded corners with the wrong shape under nonuniform zoom                                               | packages/core/src/debug/createDebugOverlayLayer.ts:190 (emitHitboxes)           |     8 |     3 | medium   |
| D18 | The viewport panel cuts off the Y zoom readout on narrow canvases                                                             | packages/core/src/debug/overlayPanels.ts:147 (emitPanels)                       |     8 |     5 | medium   |
| D19 | Stacking the layer list below the frame panel can hide layer rows                                                             | packages/core/src/debug/overlayPanels.ts:143 (emitPanels)                       |     8 |     5 | medium   |
| D20 | A clipped layer ID can contain half an emoji                                                                                  | packages/core/src/debug/overlayPanels.ts:54 (clip)                              |     8 |     5 | low      |
| D21 | The frame panel reports page-only draw costs as whole-canvas totals when a worker paints the scene                            | packages/core/src/debug/frameStats.ts:14 (frameStatsOf)                         |     9 |     4 | medium   |
| D22 | Layer groups remove their member layers from the per-layer timing report                                                      | packages/core/src/debug/frameStats.ts:19 (frameStatsOf)                         |     9 |     2 | medium   |
| D23 | The viewport overlay stays one action behind on synchronous canvases                                                          | packages/core/src/debug/createDebugOverlayLayer.ts:51 (createDebugOverlayLayer) |     9 |     1 | medium   |
| D24 | A fresh viewport gesture can inherit the previous gesture's canvas size                                                       | packages/core/src/debug/createDebugSink.ts:99 (recordViewport)                  |    10 |     1 | low      |
| D25 | Between-paint recording drops all but one hit region of the same kind                                                         | packages/core/src/debug/createDebugSink.ts:73 (recordHitbox)                    |    10 |     1 | low      |
| D26 | An active override can freeze the canvas's base debug flags                                                                   | packages/core/src/debug/override.ts:35 (useDebugOverride)                       |    10 |     1 | low      |
| D27 | Origin markers drift away from nodes on parallax layers                                                                       | packages/core/src/debug/createDebugOverlayLayer.ts:262 (emitOrigins)            |    12 |     1 | medium   |
