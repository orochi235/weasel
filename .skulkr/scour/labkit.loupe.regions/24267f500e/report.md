# labkit.loupe.regions: saturation

Repeated blind reviews of the area `labkit.loupe.regions` (12 files, 1058 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report labkit.loupe.regions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.31 |    $0.04 |     1.2 |
|   3 | codex  |       11 |   4 |       15 |   8 |   7 |       18.0 |    3.0 |    19.4% | $0.36 |    $0.05 |     1.6 |
|   4 | codex  |        9 |   0 |       15 |   5 |   4 |       17.3 |    2.3 |    10.5% | $0.31 |    $0.07 |     1.2 |
|   5 | codex  |        9 |   3 |       18 |   8 |   2 |       30.8 |   12.8 |    17.8% | $0.33 |    $0.08 |     1.4 |
|   6 | codex  |        9 |   3 |       21 |  11 |   2 |       46.2 |   25.2 |    20.9% | $0.36 |    $0.09 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       23 |       59.2 |   36.2 |    24.2% |       – |
| all sources | Chao2     |         7 |       23 |        6.0 |   36.2 |    24.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                            | where                                                                                | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A null source leaves the last frame visible because the frame loop returns before clearing the destination canvas                                                                                                 | packages/labkit/src/loupe/SourceLoupe.tsx:48                                         |     – |     0 | medium   |
| D2  | Focusable elements in the aria-hidden magnified DOM copy stay in the tab order, creating duplicate tab stops                                                                                                      | packages/labkit/src/loupe/LoupeBubble.tsx:49                                         |     – |     0 | medium   |
| D3  | routedSource stops at the first region with a source of the requested kind without checking its status, so an unavailable inner region masks a working enclosing or fallback source and the lens shows no content | packages/labkit/src/loupe/regions/routedSource.ts:41                                 |     1 |     4 | medium   |
| D4  | Replacing a region's DOM element leaves the old element registered                                                                                                                                                | packages/labkit/src/loupe/regions/lensRegionContext.ts:14 (useLensRegion)            |     2 |     5 | medium   |
| D5  | Disposing an earlier registration can remove its replacement                                                                                                                                                      | packages/labkit/src/loupe/regions/lensRegions.ts:32 (createLensRegions)              |     2 |     5 | low      |
| D6  | An inner hit test erases the outer probe's mode                                                                                                                                                                   | packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)              |     2 |     5 | low      |
| D7  | A failed source attachment leaves a routed cell behind                                                                                                                                                            | packages/labkit/src/loupe/regions/routedSource.ts:141 (createRoutedSource)           |     2 |     1 | medium   |
| D8  | A failed reroute cannot retry the same destination                                                                                                                                                                | packages/labkit/src/loupe/regions/routedSource.ts:77 (place)                         |     2 |     4 | medium   |
| D9  | A vector lens carries the previous layer's path into the next layer                                                                                                                                               | packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)                             |     2 |     5 | medium   |
| D10 | A throwing layer prevents the vector lens from showing healthy layers above it                                                                                                                                    | packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)                             |     2 |     3 | medium   |
| D11 | Rounded backing dimensions resample the vector lens's finished layer                                                                                                                                              | packages/labkit/src/loupe/canvasLens.ts:152 (drawLayers)                             |     2 |     2 | low      |
| D12 | A region update can notify listeners before the parked lens has rerouted                                                                                                                                          | packages/labkit/src/loupe/regions/routedSource.ts:93 (watch)                         |     2 |     3 | medium   |
| D13 | Slotless sampling can hit an overlay from a different lab                                                                                                                                                         | packages/labkit/src/loupe/regions/routedSource.ts:22 (anchorOf)                      |     2 |     2 | medium   |
| D14 | A detached routed handle can attach a new source when updated                                                                                                                                                     | packages/labkit/src/loupe/regions/routedSource.ts:145 (update)                       |     3 |     1 | medium   |
| D15 | LensRegion accepts two renderers and silently ignores one                                                                                                                                                         | packages/labkit/src/loupe/regions/LensRegion.tsx:23 (LensRegionProps)                |     3 |     1 | low      |
| D16 | Routing cannot see a LensRegion inside an open shadow root                                                                                                                                                        | packages/labkit/src/loupe/regions/routedSource.ts:36 (chooseAt)                      |     3 |     1 | low      |
| D17 | The pixel-mode story covers the stack's touch-action surface                                                                                                                                                      | packages/labkit/src/loupe/regions/LensRegion.stories.tsx:141 (PixelModeBesideVector) |     3 |     1 | medium   |
| D18 | A parked lens from another lab can block region routing                                                                                                                                                           | packages/labkit/src/loupe/regions/probeUnderLens.ts:49 (elementsBeneath)             |     5 |     1 | medium   |
| D19 | Pixels capture can answer from the old region for a new reticle                                                                                                                                                   | packages/labkit/src/loupe/regions/routedSource.ts:164 (capture)                      |     5 |     1 | medium   |
| D20 | Difference lenses do not recapture when a still reticle changes regions                                                                                                                                           | packages/labkit/src/loupe/regions/routedSource.ts:106 (remeasure)                    |     5 |     1 | medium   |
| D21 | Pixels mode can stay blank over a DOM trial when another trial offers pixels                                                                                                                                      | packages/labkit/src/loupe/regions/routedSource.ts:110 (createRoutedSource)           |     6 |     1 | medium   |
| D22 | Slotless routing can sample the wrong window after a trial pops out                                                                                                                                               | packages/labkit/src/loupe/regions/routedSource.ts:64 (createRoutedSource)            |     6 |     1 | medium   |
| D23 | Routed Revision and Reference sources are treated as pixel producers                                                                                                                                              | packages/labkit/src/loupe/regions/routedSource.ts:159 (createRoutedSource)           |     6 |     1 | low      |
