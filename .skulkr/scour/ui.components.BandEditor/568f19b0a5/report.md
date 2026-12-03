# ui.components.BandEditor: saturation

Repeated blind reviews of the area `ui.components.BandEditor` (16 files, 1479 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.25. `skulkr scour report ui.components.BandEditor` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         5 |       12 |       15.6 |    3.6 |    19.6% |       – |
| all sources    | Chao2     |         6 |       13 |       18.1 |    5.1 |    23.7% |       – |
| codex × claude | Chapman   |         – |       13 |       25.0 |   12.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                         | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Activating a band button by click or keyboard without a focus or pointerdown event does not select the band                                      | packages/ui/src/components/BandEditor/BandStrip.tsx:82                                        |     1 |     1 |      0 | low      |
| D2  | BandEditor draws its own drag draft even when the caller passes onInput/onRangeInput, which breaks the edit protocol                             | packages/ui/src/components/BandEditor/BandEditor.tsx:132 (BandEditor)                         |     2 |     0 |      4 | medium   |
| D3  | The `s` key throws when selectedIndex is past the last band, although the `l` and `x` branches guard that case                                   | packages/ui/src/components/BandEditor/bandCommands.ts:96 (createBandCommands → onRootKeyDown) |     2 |     0 |      5 | medium   |
| D4  | A mouse press on an unselected band calls onSelectionChange twice with the same index, once from pointerdown and again from focus                | packages/ui/src/components/BandEditor/bandCommands.ts:61 (onBandPointerDown, onBandFocus)     |     2 |     0 |      1 | low      |
| D5  | Edge-drag snapping places tick targets on the stretched drawn axis but reads the pointer on the committed axis, so snaps land at the wrong place | packages/ui/src/components/BandEditor/BandEditor.tsx:142 (BandEditor, useTrackPointer)        |     3 |     0 |      2 | medium   |
| D6  | `l` with an out-of-range selection fires onChange with an unchanged value                                                                        | packages/ui/src/components/BandEditor/bandCommands.ts:91 (onRootKeyDown, key === 'l')         |     3 |     0 |      2 | medium   |
| D7  | Hovering a selected band drops its accent fill because .band:hover overrides .selected                                                           | packages/ui/src/components/BandEditor/BandEditor.module.css:110                               |     3 |     0 |      1 | low      |
| D8  | The max end of the ruler ignores the consumer's tagged display that the min end uses                                                             | packages/ui/src/components/BandEditor/BandEditor.tsx:180 (ruler ends), BandEditor.tsx:155     |     3 |     0 |      2 | low      |
| D9  | Backspace, the Mac delete key, does not merge the selected band because bandKey does not map it                                                  | packages/ui/src/components/BandEditor/bandCommands.ts:11 (bandKey)                            |     4 |     0 |      1 | medium   |
| D10 | A long band label is clipped at both ends and never shows an ellipsis                                                                            | packages/ui/src/components/BandEditor/BandEditor.module.css:150 (.bandContent)                |     4 |     0 |      1 | medium   |
| D11 | The band's accessible name gives the range's upper end untagged when the band list is tagged                                                     | packages/ui/src/components/BandEditor/retag.ts:45 (bandName)                                  |     4 |     0 |      1 | low      |
| D12 | A seam or band drag released where it started leaves the draft set forever, so the editor stops taking the pointer                               | packages/ui/src/components/BandEditor/useBandDraft.ts:74 (seamInput / seamCommit)             |     5 |     0 |      2 | high     |
| D13 | A second pointer can start an edge drag during a seam drag (or the reverse), and both write over one shared draft                                | packages/ui/src/components/BandEditor/useBandDraft.ts:52 (drag), :70 (seamInput)              |     5 |     0 |      1 | low      |
