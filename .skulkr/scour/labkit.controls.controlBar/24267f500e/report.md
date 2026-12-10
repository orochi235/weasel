# labkit.controls.controlBar: saturation

Repeated blind reviews of the area `labkit.controls.controlBar` (6 files, 869 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.48). The next defect should cost about $0.52. `skulkr scour report labkit.controls.controlBar` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       11 |  11 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.36 |    $0.03 |     2.3 |
|   3 | codex  |        9 |   0 |       11 |   1 |  10 |       11.0 |    0.0 |     0.4% | $0.27 |    $0.06 |     1.7 |
|   4 | codex  |       11 |   1 |       12 |   1 |   2 |       12.2 |    0.2 |     1.3% | $0.33 |    $0.08 |     1.8 |
|   5 | codex  |        8 |   1 |       13 |   2 |   1 |       13.4 |    0.4 |     3.9% | $0.29 |    $0.10 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       13.4 |    0.4 |     4.1% |       – |
| all sources | Chao2     |         6 |       13 |        5.0 |    0.4 |     4.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                     | where                                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A hidden subgroup can leave an empty popover button in a control bar       | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     4 | medium   |
| D2  | A disabled subgroup still opens from its control bar button                | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     4 | medium   |
| D3  | A strip still draws a separator whose showIf is false                      | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     4 | medium   |
| D4  | Conditions in a compound alias dialog keep reading committed values        | packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)                         |     2 |     4 | medium   |
| D5  | Paired toggle flags lose the sibling values their encodings need           | packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)                               |     2 |     4 | medium   |
| D6  | ControlPanel showHidden cannot reveal a hidden leaf inside a bar           | packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)                              |     2 |     3 | medium   |
| D7  | Matrix numbers can silently lose digits in narrow value columns            | packages/labkit/src/controls/ControlMatrix.less:184 (.lk-control-matrix__value.is-number) |     2 |     3 | medium   |
| D8  | Matrix stories force horizontal overflow on narrow viewports               | packages/labkit/src/controls/ControlMatrix.stories.less:6 (.lk-control-matrix-story)      |     2 |     4 | low      |
| D9  | The PlainGrid story opens an unwired editor for its Ease cells             | packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)                      |     2 |     4 | low      |
| D10 | Auto-capable fields lose their pin controls when drawn in a bar            | packages/labkit/src/controls/ControlBar.tsx:77 (ControlBar)                               |     2 |     3 | medium   |
| D11 | Lifted matrix headers lose column alignment under an alternate panel motif | packages/labkit/src/controls/ControlMatrix.less:52 (.lk-control-matrix-panel)             |     2 |     2 | medium   |
| D12 | Compound dialogs stay editable when their row becomes disabled.            | packages/labkit/src/controls/CompoundRow.tsx:102 (CompoundRow)                            |     4 |     1 | medium   |
| D13 | Matrix switch thumbs move in the wrong direction in RTL.                   | packages/labkit/src/controls/ControlMatrix.less:213 (switch thumb)                        |     5 |     1 | low      |
