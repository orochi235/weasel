# ui.components.BandEditor: saturation

Repeated blind reviews of the area `ui.components.BandEditor` (16 files, 1479 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.69. `skulkr scour report ui.components.BandEditor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.3 |
|   2 | claude |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.45 |    $0.42 |     4.5 |
|   3 | claude |        6 |   4 |        8 |   6 |   2 |       14.0 |    6.0 |    45.0% | $1.02 |    $0.34 |     3.8 |
|   4 | claude |        5 |   3 |       11 |   7 |   3 |       17.1 |    6.1 |    34.0% | $1.01 |    $0.34 |     3.9 |
|   5 | claude |        4 |   2 |       13 |   8 |   3 |       21.5 |    8.5 |    32.1% | $1.39 |    $0.39 |     3.7 |
|   6 | claude |        3 |   0 |       13 |   7 |   4 |       18.1 |    5.1 |    23.7% | $0.85 |    $0.46 |     3.0 |
|   7 | claude |        6 |   6 |       19 |  13 |   4 |       37.1 |   18.1 |    39.3% | $2.49 |    $0.44 |     7.5 |
|   8 | claude |        3 |   2 |       21 |  14 |   5 |       38.1 |   17.1 |    38.5% | $2.14 |    $0.50 |     6.0 |
|   9 | claude |        1 |   1 |       22 |  15 |   5 |       42.0 |   20.0 |    40.7% | $1.08 |    $0.53 |     3.8 |
|  10 | claude |        2 |   1 |       23 |  15 |   6 |       39.9 |   16.9 |    38.3% | $1.63 |    $0.58 |     6.1 |
|  11 | claude |        3 |   1 |       24 |  14 |   8 |       35.1 |   11.1 |    32.2% | $1.60 |    $0.62 |     5.8 |
|  12 | claude |        2 |   1 |       25 |  15 |   7 |       39.7 |   14.7 |    33.7% | $1.35 |    $0.65 |     5.1 |
|  13 | claude |        3 |   1 |       26 |  15 |   7 |       40.8 |   14.8 |    31.6% | $1.47 |    $0.68 |     5.7 |
|  14 | claude |        2 |   0 |       26 |  14 |   8 |       37.4 |   11.4 |    28.0% | $1.31 |    $0.73 |     4.6 |
|  15 | claude |        3 |   2 |       28 |  16 |   7 |       45.1 |   17.1 |    30.7% | $2.05 |    $0.75 |     7.6 |
|  16 | claude |        2 |   0 |       28 |  15 |   8 |       41.2 |   13.2 |    27.5% | $1.01 |    $0.79 |     3.5 |
|  17 | claude |        2 |   2 |       30 |  17 |   8 |       47.0 |   17.0 |    30.3% | $1.76 |    $0.79 |     6.5 |
|  18 | claude |        3 |   1 |       31 |  17 |   9 |       46.2 |   15.2 |    28.6% | $1.62 |    $0.82 |     6.1 |
|  19 | claude |        3 |   0 |       31 |  15 |  11 |       40.7 |    9.7 |    23.5% | $1.46 |    $0.87 |     4.3 |
|  20 | claude |        3 |   1 |       32 |  16 |  11 |       43.1 |   11.1 |    24.1% | $1.72 |    $0.89 |     6.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        20 |       32 |       20.0 |   31.0 |    49.2% |       – |
| codex × claude | Chapman   |         – |       32 |       63.0 |   31.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                                                          | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Activating a band button by click or keyboard without a focus or pointerdown event does not select the band                                             | packages/ui/src/components/BandEditor/BandStrip.tsx:82                                                                                         |     1 |     1 |      0 | low      |
| D2  | BandEditor draws its own drag draft even when the caller passes onInput/onRangeInput, which breaks the edit protocol                                    | packages/ui/src/components/BandEditor/BandEditor.tsx:132 (BandEditor)                                                                          |     2 |     0 |      4 | medium   |
| D3  | The `s` key throws when selectedIndex is past the last band, although the `l` and `x` branches guard that case                                          | packages/ui/src/components/BandEditor/bandCommands.ts:96 (createBandCommands → onRootKeyDown)                                                  |     2 |     0 |      6 | medium   |
| D4  | A mouse press on an unselected band calls onSelectionChange twice with the same index, once from pointerdown and again from focus                       | packages/ui/src/components/BandEditor/bandCommands.ts:61 (onBandPointerDown, onBandFocus)                                                      |     2 |     0 |      1 | low      |
| D5  | Edge-drag snapping places tick targets on the stretched drawn axis but reads the pointer on the committed axis, so snaps land at the wrong place        | packages/ui/src/components/BandEditor/BandEditor.tsx:142 (BandEditor, useTrackPointer)                                                         |     3 |     0 |      2 | medium   |
| D6  | `l` with an out-of-range selection fires onChange with an unchanged value                                                                               | packages/ui/src/components/BandEditor/bandCommands.ts:91 (onRootKeyDown, key === 'l')                                                          |     3 |     0 |      2 | medium   |
| D7  | Hovering a selected band drops its accent fill because .band:hover overrides .selected                                                                  | packages/ui/src/components/BandEditor/BandEditor.module.css:110                                                                                |     3 |     0 |      1 | low      |
| D8  | The max end of the ruler ignores the consumer's tagged display that the min end uses                                                                    | packages/ui/src/components/BandEditor/BandEditor.tsx:180 (ruler ends), BandEditor.tsx:155                                                      |     3 |     0 |      2 | low      |
| D9  | Backspace, the Mac delete key, does not merge the selected band because bandKey does not map it                                                         | packages/ui/src/components/BandEditor/bandCommands.ts:11 (bandKey)                                                                             |     4 |     0 |      1 | medium   |
| D10 | A long band label is clipped at both ends and never shows an ellipsis                                                                                   | packages/ui/src/components/BandEditor/BandEditor.module.css:150 (.bandContent)                                                                 |     4 |     0 |      1 | medium   |
| D11 | The band's accessible name gives the range's upper end untagged when the band list is tagged                                                            | packages/ui/src/components/BandEditor/retag.ts:45 (bandName)                                                                                   |     4 |     0 |      1 | low      |
| D12 | A seam or band drag released where it started leaves the draft set forever, so the editor stops taking the pointer                                      | packages/ui/src/components/BandEditor/useBandDraft.ts:74 (seamInput / seamCommit)                                                              |     5 |     0 |      2 | high     |
| D13 | A second pointer can start an edge drag during a seam drag (or the reverse), and both write over one shared draft                                       | packages/ui/src/components/BandEditor/useBandDraft.ts:52 (drag), :70 (seamInput)                                                               |     5 |     0 |      2 | medium   |
| D14 | A read-only or disabled BandEditor still shows drag cursors, and disabled dims only the strip                                                           | packages/ui/src/components/BandEditor/BandEditor.module.css:100 (.band), :41 (.ruler), .seam/.edge rules                                       |     7 |     0 |      2 | medium   |
| D15 | A seam can be dragged or stepped with Home/End onto its neighbor, leaving a zero-width band nothing can click or split                                  | packages/ui/src/components/BandEditor/BandStrip.tsx:57 (neighbors bounds)                                                                      |     7 |     0 |      2 | medium   |
| D16 | Band buttons carry aria-readonly, which the button role does not support                                                                                | packages/ui/src/components/BandEditor/BandStrip.tsx:81 (renderRegion, hold.focus)                                                              |     7 |     0 |      4 | low      |
| D17 | A touch long-press on a band toggles its lock through the context-menu handler                                                                          | packages/ui/src/components/BandEditor/bandCommands.ts:83 (onBandContextMenu)                                                                   |     7 |     0 |      2 | low      |
| D18 | A Mac Ctrl+click, which is a secondary click, on the ruler splits a band                                                                                | packages/ui/src/components/BandEditor/bandCommands.ts:55 (onTrackPointerDown)                                                                  |     7 |     0 |      1 | low      |
| D19 | A ruler-click split ignores the tick snapping that seam and edge drags apply                                                                            | packages/ui/src/components/BandEditor/bandCommands.ts:58 (onTrackPointerDown)                                                                  |     7 |     0 |      1 | low      |
| D20 | A ruler split left of the focused band shifts the selection index but focus stays on the old DOM slot, so focus and selection end up on different bands | packages/ui/src/components/BandEditor/bandCommands.ts:46 (createBandCommands → splitAt, via onTrackPointerDown :55)                            |     8 |     0 |      5 | medium   |
| D21 | Docs and story say a band-body drag keeps the band's span, but on the default log scale it keeps the ratio instead                                      | packages/ui/src/components/BandEditor/BandEditor.tsx:95 (BandEditor docblock); BandEditor.stories.tsx:101 (DragABandBody)                      |     8 |     0 |      1 | low      |
| D22 | A key edit (l, s, x/Delete) made while a seam, band or edge drag is in progress is overwritten when that drag commits its stale draft                   | packages/ui/src/components/BandEditor/bandCommands.ts:107 (onRootKeyDown)                                                                      |     9 |     0 |      5 | medium   |
| D23 | bands.ts is an empty leftover module                                                                                                                    | packages/ui/src/components/BandEditor/bands.ts:1                                                                                               |    10 |     0 |      2 | low      |
| D24 | Dragging a seam back to its start point mid-drag clears the dragging state, so pointer events turn back on under the drag that is still in progress     | packages/ui/src/components/BandEditor/useBandDraft.ts:76 (seamInput), packages/ui/src/components/BandEditor/BandEditor.tsx:146 (data-dragging) |    11 |     0 |      1 | low      |
| D25 | Without a controlled selectedIndex, clicking a band selects nothing and the x / s / l keys do nothing                                                   | packages/ui/src/components/BandEditor/bandCommands.ts:110 (onRootKeyDown)                                                                      |    12 |     0 |      2 | low      |
| D26 | splitBand's default keepData shares the payload object between both halves instead of duplicating it as its doc says                                    | packages/ui/src/components/BandEditor/BandEditor.tsx:73 (keepData)                                                                             |    13 |     0 |      1 | low      |
| D27 | A keyboard merge inside a shadow root drops focus to the document instead of moving it to the absorbing band                                            | packages/ui/src/components/BandEditor/bandCommands.ts:97 (mergeSelected)                                                                       |    15 |     0 |      1 | low      |
| D28 | RescaleTheRange story (and Wrapper) reseeds min/max from controls but not the bands, so raising min past a seam draws an inverted band                  | packages/ui/src/components/BandEditor/BandEditor.stories.tsx:152 (RangeWrapper)                                                                |    15 |     0 |      1 | low      |
| D29 | A range end's key step calls onRangeChange without first sending onRangeInput, unlike a seam's key step, which sends onInput                            | packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:103 (onKeyDown)                                                                      |    17 |     0 |      1 | low      |
| D30 | label={null} or label={false} renders an empty label element and names the group from it                                                                | packages/ui/src/components/BandEditor/BandEditor.tsx:155-158 (BandEditor)                                                                      |    17 |     0 |      1 | low      |
| D31 | With an empty value, the min edge handle reports aria-valuemin and aria-valuemax both equal to max while aria-valuenow is min                           | packages/ui/src/components/BandEditor/scale.ts:13 (unitEdges); packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:57,112                |    18 |     0 |      2 | low      |
| D32 | The EditATonesRamp story shows controls that have no effect on it                                                                                       | packages/ui/src/components/BandEditor/BandEditor.stories.tsx:209 (EditATonesRamp)                                                              |    20 |     0 |      1 | low      |
