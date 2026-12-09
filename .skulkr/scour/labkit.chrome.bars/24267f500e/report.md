# labkit.chrome.bars: saturation

Repeated blind reviews of the area `labkit.chrome.bars` (8 files, 770 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (7.2%). The next defect should cost about $0.36. `skulkr scour report labkit.chrome.bars` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.02 |    $0.02 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.30 |    $0.04 |     2.1 |
|   3 | codex  |        7 |   1 |       10 |   4 |   6 |       10.9 |    0.9 |    10.0% | $0.25 |    $0.06 |     1.6 |
|   4 | codex  |        9 |   1 |       11 |   2 |   4 |       11.4 |    0.4 |     3.4% | $0.30 |    $0.08 |     1.8 |
|   5 | codex  |        8 |   1 |       12 |   3 |   2 |       13.8 |    1.8 |     6.8% | $0.38 |    $0.10 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       12 |       13.9 |    1.9 |     7.2% |       – |
| all sources | Chao2     |         6 |       12 |        5.0 |    1.9 |     7.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                                                                                                                                                                                                                                                           | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A contribution for another region can move a title-bar action into the trailing group.  | packages/labkit/src/chrome/regions/TitleBarRegion.tsx and packages/labkit/src/chrome/regions/groupsOf.ts                                                                                                                                                                                        |     1 |     1 | low      |
| D2  | Region renderers display custom contributions addressed to other regions.               | packages/labkit/src/chrome/regions/ToolbarRegion.tsx:51 (renderEntry), packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion), packages/labkit/src/chrome/regions/TitleBarRegion.tsx:22 (renderEntry), packages/labkit/src/chrome/regions/ViewportRegion.tsx:31 (ViewportRegion) |     2 |     4 | medium   |
| D3  | Start-marked entries can render behind unmarked entries.                                | packages/labkit/src/chrome/regions/groupsOf.ts:43 (groupsOf)                                                                                                                                                                                                                                    |     2 |     3 | low      |
| D4  | Icon-only toolbar menus omit their label tooltip.                                       | packages/labkit/src/chrome/regions/ToolbarRegion.tsx:42 (renderMenu)                                                                                                                                                                                                                            |     2 |     4 | medium   |
| D5  | A conditional readout leaves a blank cell and separator when it returns null.           | packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion)                                                                                                                                                                                                                           |     2 |     4 | low      |
| D6  | The built-in zoom control overflows the narrow viewport cluster.                        | packages/labkit/src/chrome/regions/ViewportRegion.less:22 (viewport control item sizing)                                                                                                                                                                                                        |     2 |     4 | medium   |
| D7  | Copy settings includes lab values unrelated to the trial.                               | packages/labkit/src/chrome/trialActions.tsx:28 (settingsJson)                                                                                                                                                                                                                                   |     2 |     4 | medium   |
| D8  | Copy settings omits an unresolved auto field whose default is displayed in the panel.   | packages/labkit/src/chrome/trialActions.tsx:26 (settingsJson)                                                                                                                                                                                                                                   |     2 |     3 | medium   |
| D9  | Copy settings silently fails when clipboard access is unavailable.                      | packages/labkit/src/chrome/trialActions.tsx:86 (trialActions)                                                                                                                                                                                                                                   |     2 |     2 | low      |
| D10 | Multiple end groups spread across the toolbar instead of clustering at its far end.     | packages/labkit/src/chrome/regions/ToolbarRegion.tsx:96 (ToolbarRegion)                                                                                                                                                                                                                         |     3 |     2 | medium   |
| D11 | The chrome context incorrectly tells consumers that a 3D trial has no zoom.             | packages/labkit/src/chrome/types.ts:200 (TrialChromeContext)                                                                                                                                                                                                                                    |     4 |     1 | low      |
| D12 | Viewport arrow navigation intercepts arrow-key input on buttons inside custom controls. | packages/labkit/src/chrome/regions/ViewportRegion.tsx:20 (ViewportRegion)                                                                                                                                                                                                                       |     5 |     1 | medium   |
