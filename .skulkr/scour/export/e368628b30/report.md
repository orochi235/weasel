# export: saturation

Repeated blind reviews of the area `export` (12 files, 628 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report export` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.2 |
|   2 | claude |        3 |   2 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.96 |    $0.23 |     1.2 |
|   3 | claude |        1 |   1 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.55 |    $0.28 |     1.1 |
|   4 | claude |        2 |   1 |        7 |   5 |   2 |       11.7 |    4.7 |    43.9% | $0.43 |    $0.30 |     0.8 |
|   5 | claude |        0 |   0 |        7 |   5 |   2 |       12.0 |    5.0 |    46.3% | $0.38 |    $0.36 |     1.0 |
|   6 | codex  |        2 |   2 |        9 |   7 |   2 |       19.2 |   10.2 |    57.1% | $0.15 |    $0.29 |     0.2 |
|   7 | codex  |        7 |   7 |       16 |  14 |   2 |       58.0 |   42.0 |    74.2% | $0.50 |    $0.20 |     2.2 |
|   8 | codex  |        5 |   1 |       17 |  11 |   6 |       25.8 |    8.8 |    41.4% | $0.32 |    $0.20 |     1.2 |
|   9 | codex  |        3 |   0 |       17 |  10 |   5 |       25.9 |    8.9 |    34.2% | $0.30 |    $0.22 |     1.1 |
|  10 | codex  |        8 |   3 |       20 |  12 |   4 |       36.2 |   16.2 |    32.9% | $0.41 |    $0.21 |     1.6 |
|  11 | codex  |        7 |   2 |       22 |  13 |   4 |       41.2 |   19.2 |    29.9% | $0.36 |    $0.21 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       13 |       20.2 |    7.2 |    17.1% |       – |
| all sources    | Chao2     |        11 |       22 |       11.0 |   34.0 |    60.7% |       – |
| codex × claude | Chapman   |         – |       22 |       56.0 |   34.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                             | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | selectionRegion ignores consuming ancestors, so a consumed (never drawn) child yields a selection export region                                      | packages/export/src/selectionRegion.ts:50                         |     1 |     1 |      1 | medium   |
| D2  | A selected parent's drawn bounds include annotation-layer descendants that export excludes, enlarging the crop                                       | packages/export/src/selectionRegion.ts:29 (drawnAabbOf)           |     1 |     1 |      0 | medium   |
| D3  | Strict PNG export validates the warmup plan's diagnostics, not the final plan's, so losses introduced after warmup go unreported                     | packages/export/src/regionPng.ts:25 (capturePngRegion)            |     1 |     1 |      0 | medium   |
| D4  | selectionRegion omits the copies a selected container draws via copiesFromPose, so the exported crop cuts them off                                   | packages/export/src/selectionRegion.ts:35 (selectionRegion)       |     2 |     0 |      1 | medium   |
| D5  | shownIds recurses into children of a consumesChildren node on a hidden or annotation layer, counting ones the render walk never paints               | packages/export/src/selectionRegion.ts:51 (shownIds)              |     2 |     0 |      1 | low      |
| D6  | selectionRegion treats a zero-width or zero-height region as drawing something, so the PNG export then refuses it                                    | packages/export/src/selectionRegion.ts:38 (selectionRegion)       |     3 |     0 |      2 | low      |
| D7  | Dev 'unread option' warning is suppressed for an override of the same format id that reads different options                                         | packages/export/src/exportFormats.ts:89 (warnUnreadOptions)       |     4 |     0 |      1 | low      |
| D8  | Copy expansion walks only from the selected node upward, so copies drawn by a nested group inside the selected subtree are cropped out of the export | packages/export/src/selectionRegion.ts:36 (selectionRegion)       |     6 |     1 |      0 | medium   |
| D9  | Function-backed region is resolved separately for warm and capture, so after a pan the capture reads a region that attempt never warmed              | packages/export/src/captureExport.ts:61                           |     6 |     1 |      0 | low      |
| D10 | A registered export format can require an option that the dispatcher omits when calling it                                                           | packages/export/src/exportFormats.ts:38 (registerExportFormat)    |     7 |     5 |      0 | medium   |
| D11 | A failed warm from a superseded revision aborts the capture instead of being discarded and retried                                                   | packages/export/src/captureExport.ts:62 (captureExport)           |     7 |     3 |      0 | medium   |
| D12 | Capturing a region given as a DOMRect drops all four of its coordinates                                                                              | packages/export/src/captureExport.ts:34 (exportRegionsOf)         |     7 |     1 |      0 | medium   |
| D13 | The placedRects test fixture underestimates the output bounds of rotated or sheared rectangles                                                       | packages/export/src/placedRects.fixture.ts:16 (placedRects)       |     7 |     5 |      0 | low      |
| D14 | Flipped, downscaled selection exports crop screen-pixel strokes                                                                                      | packages/export/src/selectionRegion.ts:33 (selectionRegion)       |     7 |     2 |      0 | medium   |
| D15 | A PNG export waits on image loads that lie outside its region                                                                                        | packages/export/src/regionPng.ts:25 (capturePngRegion)            |     7 |     3 |      0 | medium   |
| D16 | Parallel PNG encodes retain their WebGL contexts after the pixels have been read back                                                                | packages/export/src/regionPng.ts:56 (exportRegionPng)             |     7 |     1 |      0 | medium   |
| D17 | A strict PNG export is rejected because of a diagnostic from a superseded warm plan, even though the final export is complete                        | packages/export/src/regionPng.ts:25 (capturePngRegion)            |     8 |     4 |      0 | medium   |
| D18 | A PNG export can silently omit an image that is first requested by the final plan, after warming                                                     | packages/export/src/regionPng.ts:28 (capturePngRegion)            |    10 |     2 |      0 | medium   |
| D19 | Direct PNG export rereads a mutable scale after warming at the original scale, so it captures at a scale it never warmed                             | packages/export/src/regionPng.ts:53 (exportRegionPng)             |    10 |     1 |      0 | low      |
| D20 | Capture accepts an asynchronous read, which can finish outside the revision that was checked                                                         | packages/export/src/captureExport.ts:24 (ExportCaptureSteps.read) |    10 |     1 |      0 | medium   |
| D21 | Named PNG options cannot be passed directly to the registered PNG format                                                                             | packages/export/src/exportFormats.ts:66 (exportRegions)           |    11 |     1 |      0 | medium   |
| D22 | Selection export accepts content that lies fully outside a curved clip, so it yields a region for something never drawn                              | packages/export/src/selectionRegion.ts:34 (selectionRegion)       |    11 |     1 |      0 | medium   |
