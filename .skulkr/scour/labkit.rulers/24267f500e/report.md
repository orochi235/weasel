# labkit.rulers: saturation

Repeated blind reviews of the area `labkit.rulers` (11 files, 1127 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.34. `skulkr scour report labkit.rulers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.34 |    $0.04 |     2.1 |
|   3 | codex  |        9 |   2 |       10 |   3 |   7 |       10.4 |    0.4 |     5.3% | $0.31 |    $0.07 |     2.0 |
|   4 | codex  |        9 |   2 |       12 |   4 |   2 |       15.0 |    3.0 |    11.5% | $0.31 |    $0.08 |     2.0 |
|   5 | codex  |        6 |   0 |       12 |   3 |   3 |       13.2 |    1.2 |     6.3% | $0.32 |    $0.11 |     1.8 |
|   6 | codex  |        4 |   4 |       16 |   7 |   3 |       22.8 |    6.8 |    16.6% | $0.29 |    $0.10 |     1.0 |
|   7 | codex  |        6 |   2 |       18 |   5 |   7 |       19.5 |    1.5 |     8.1% | $0.34 |    $0.11 |     1.3 |
|   8 | codex  |        4 |   1 |       19 |   6 |   4 |       22.9 |    3.9 |    11.0% | $0.33 |    $0.12 |     1.2 |
|   9 | codex  |        4 |   1 |       20 |   7 |   4 |       25.4 |    5.4 |    12.3% | $0.31 |    $0.13 |     1.3 |
|  10 | codex  |        5 |   0 |       20 |   6 |   4 |       24.1 |    4.1 |     9.5% | $0.35 |    $0.15 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        9.2 |    1.2 |    11.2% |       – |
| all sources | Chao2     |        11 |       20 |       10.0 |    4.1 |     9.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                 | where                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | The trial overview provides no keyboard control for recentering or panning the camera. | packages/labkit/src/overview/TrialOverview.tsx:98                     |     1 |     1 | low      |
| D2  | The overview’s viewport outline lags externally controlled camera changes.             | packages/labkit/src/overview/TrialOverview.tsx:271 (ChromeCanvas)     |     2 |     4 | medium   |
| D3  | Resizing a Stage leaves the overview’s viewport outline at its previous size.          | packages/labkit/src/overview/TrialOverview.tsx:272 (ChromeCanvas)     |     2 |     4 | medium   |
| D4  | Redrawing the overview on one canvas changes how independent layers composite.         | packages/labkit/src/overview/TrialOverview.tsx:240 (LayersCanvas)     |     2 |     4 | medium   |
| D5  | A bounded guide is drawn where it cannot be grabbed.                                   | packages/labkit/src/rulers/CameraRulers.tsx:35 (guideLine)            |     2 |     3 | low      |
| D6  | The camera snap dep ignores per-gesture source selection.                              | packages/labkit/src/rulers/guideSnap.ts:39 (createPointSnapDep)       |     2 |     4 | medium   |
| D7  | Enabling guide snapping drops point gesture constraints.                               | packages/labkit/src/rulers/guideSnap.ts:67 (createPointSnapDep)       |     2 |     4 | medium   |
| D8  | The property-test run override accepts an infinite count.                              | packages/labkit/src/pbt.fixture.ts:14 (runs)                          |     2 |     2 | low      |
| D9  | Two overviews treat each other's pointer as their own.                                 | packages/labkit/src/overview/TrialOverview.tsx:369 (OverviewDispatch) |     3 |     2 | low      |
| D10 | Guide snapping uses camera-world coordinates for gestures in a gesture plane.          | packages/labkit/src/rulers/guideSnap.ts:55 (createPointSnapDep)       |     3 |     1 | low      |
| D11 | A Safari trackpad pinch over the overview reaches the stage.                           | packages/labkit/src/overview/TrialOverview.tsx:377 (OverviewDispatch) |     4 |     2 | medium   |
| D12 | Framing a subrectangle relocates the DOM preview's content.                            | packages/labkit/src/overview/TrialOverview.tsx:173 (Overview)         |     4 |     1 | medium   |
| D13 | A layer that throws while drawing in the overview aborts drawing of the other layers.  | packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)   |     6 |     5 | medium   |
| D14 | Overview navigation keys intercept editing keystrokes in an input inside the overview. | packages/labkit/src/overview/overviewKeys.ts:64 (useOverviewKeys)     |     6 |     5 | medium   |
| D15 | Overview repaints can stroke paths left over from previous frames.                     | packages/labkit/src/overview/overviewCanvases.tsx:67 (LayersCanvas)   |     6 |     5 | medium   |
| D16 | The schema fixture can generate groups nested deeper than its documented limit.        | packages/labkit/src/pbt.fixture.ts:204 (shapeSpec)                    |     6 |     3 | low      |
| D17 | An unframed canvas overview advertises a Home keyboard shortcut that does nothing.     | packages/labkit/src/overview/TrialOverview.tsx:133 (Overview)         |     7 |     1 | low      |
| D18 | Turning rulers off leaves an active guide preview visible.                             | packages/labkit/src/rulers/CameraRulers.tsx:87 (CameraRulers)         |     7 |     1 | low      |
| D19 | A stable overview element can show a stale stage viewport after a view change.         | packages/labkit/src/overview/overviewCanvases.tsx:120 (ChromeCanvas)  |     8 |     1 | medium   |
| D20 | The overview drops caller layers whose ids share an internal prefix.                   | packages/labkit/src/overview/overviewCanvases.tsx:39 (shownLayers)    |     9 |     2 | low      |
