# labkit.controls.controlBar: saturation

Repeated blind reviews of the area `labkit.controls.controlBar` (6 files, 869 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report labkit.controls.controlBar` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       11 |  11 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.36 |    $0.04 |     2.3 |
|   3 | codex  |        9 |   0 |       10 |   1 |   9 |       10.0 |    0.0 |     0.5% | $0.27 |    $0.06 |     1.7 |
|   4 | codex  |       11 |   1 |       11 |   1 |   2 |       11.2 |    0.2 |     1.5% | $0.33 |    $0.09 |     1.8 |
|   5 | codex  |        8 |   1 |       12 |   2 |   1 |       12.4 |    0.4 |     4.3% | $0.29 |    $0.10 |     1.7 |
|   6 | codex  |        5 |   4 |       16 |   6 |   1 |       22.3 |    6.3 |    13.7% | $0.38 |    $0.10 |     1.4 |
|   7 | codex  |        6 |   4 |       20 |   8 |   3 |       29.1 |    9.1 |    15.1% | $0.41 |    $0.10 |     1.7 |
|   8 | codex  |        5 |   1 |       21 |   7 |   3 |       28.1 |    7.1 |    12.0% | $0.35 |    $0.11 |     1.5 |
|   9 | codex  |        3 |   1 |       22 |   8 |   2 |       36.2 |   14.2 |    13.7% | $0.39 |    $0.13 |     1.6 |
|  10 | codex  |        5 |   1 |       23 |   7 |   4 |       28.5 |    5.5 |    10.4% | $0.38 |    $0.14 |     1.5 |
|  11 | codex  |        5 |   1 |       24 |   8 |   3 |       33.7 |    9.7 |    11.4% | $0.36 |    $0.15 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       12 |       19.5 |    7.5 |    18.9% |       – |
| all sources | Chao2     |        12 |       24 |       11.0 |    9.8 |    11.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A hidden subgroup can leave an empty popover button in a control bar          | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     4 | medium   |
| D2  | A disabled subgroup still opens from its control bar button                   | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     5 | medium   |
| D3  | A strip still draws a separator whose showIf is false                         | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     4 | medium   |
| D4  | Conditions in a compound alias dialog keep reading committed values           | packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)                         |     2 |     4 | medium   |
| D5  | Paired toggle flags lose the sibling values their encodings need              | packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)                               |     2 |     4 | medium   |
| D6  | ControlPanel showHidden cannot reveal a hidden leaf inside a bar              | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     3 | medium   |
| D7  | Matrix numbers can silently lose digits in narrow value columns               | packages/labkit/src/controls/ControlMatrix.less:184 (.lk-control-matrix__value.is-number) |     2 |     3 | medium   |
| D8  | Matrix stories force horizontal overflow on narrow viewports                  | packages/labkit/src/controls/ControlMatrix.stories.less:6 (.lk-control-matrix-story)      |     2 |     4 | low      |
| D9  | The PlainGrid story opens an unwired editor for its Ease cells                | packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)                      |     2 |     4 | low      |
| D10 | Auto-capable fields lose their pin controls when drawn in a bar               | packages/labkit/src/controls/ControlBar.tsx:77 (ControlBar)                               |     2 |     3 | medium   |
| D11 | Lifted matrix headers lose column alignment under an alternate panel motif    | packages/labkit/src/controls/ControlMatrix.less:52 (.lk-control-matrix-panel)             |     2 |     2 | medium   |
| D12 | Compound dialogs stay editable when their row becomes disabled.               | packages/labkit/src/controls/CompoundRow.tsx:102 (CompoundRow)                            |     4 |     1 | medium   |
| D13 | Matrix switch thumbs move in the wrong direction in RTL.                      | packages/labkit/src/controls/ControlMatrix.less:213 (switch thumb)                        |     5 |     1 | low      |
| D14 | Reset buttons disappear from inline groups inside bars                        | packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)                              |     6 |     5 | medium   |
| D15 | A renderer registered for a text-list entry is ignored by the compound dialog | packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)                         |     6 |     5 | medium   |
| D16 | Matrix editors cannot shrink to fit narrow viewports                          | packages/labkit/src/controls/ControlMatrix.less:317 (.lk-control-matrix__editor)          |     6 |     1 | low      |
| D17 | RTL matrix row labels put the column gutter on the wrong side                 | packages/labkit/src/controls/ControlMatrix.less:112 (.lk-control-matrix__label)           |     6 |     1 | low      |
| D18 | Compound dialog conditions read pinned values for auto settings               | packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)                            |     7 |     5 | medium   |
| D19 | Matrix labels reserve help-icon space even when there is no help icon         | packages/labkit/src/controls/ControlMatrix.less:118 (row label styles)                    |     7 |     3 | low      |
| D20 | Matrix switches spill outside their cells in narrow layouts                   | packages/labkit/src/controls/ControlMatrix.less:199 (switch track styles)                 |     7 |     2 | low      |
| D21 | Looks story promises inheritance for pinned cells in the Defaults column      | packages/labkit/src/controls/ControlMatrix.stories.tsx:91 (Looks)                         |     7 |     1 | low      |
| D22 | An external alias falls back to stale fields when its draft hides the target  | packages/labkit/src/controls/CompoundRow.tsx:94 (externalLeaf)                            |     8 |     1 | medium   |
| D23 | Disabled matrix cells with a reason still look interactive                    | packages/labkit/src/controls/ControlMatrix.less:143 (disabled cell styles)                |     9 |     2 | medium   |
| D24 | Matrix stories still inherit when their inherit prop is turned off            | packages/labkit/src/controls/ControlMatrix.stories.tsx:76 (useLooks)                      |    10 |     1 | low      |
| D25 | Reduced-motion mode still animates the matrix switch track                    | packages/labkit/src/controls/ControlMatrix.less:235 (.lk-control-matrix__track)           |    11 |     1 | low      |
