# labkit.controls.matrix: saturation

Repeated blind reviews of the area `labkit.controls.matrix` (8 files, 851 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report labkit.controls.matrix` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.24 |    $0.12 |     0.2 |
|   2 | codex  |       10 |   9 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.53 |    $0.07 |     2.0 |
|   3 | codex  |       12 |   2 |       13 |   3 |   9 |       13.3 |    0.3 |     3.1% | $0.58 |    $0.10 |     2.3 |
|   4 | codex  |       11 |   2 |       15 |   5 |   1 |       18.8 |    3.8 |    12.6% | $0.60 |    $0.13 |     2.3 |
|   5 | codex  |       11 |   1 |       16 |   5 |   1 |       20.0 |    4.0 |     9.9% | $0.53 |    $0.15 |     2.2 |
|   6 | codex  |        9 |   9 |       25 |  14 |   1 |       62.9 |   37.9 |    24.7% | $0.48 |    $0.12 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        9 |          – |      – |        – |       – |
| all sources | Chao2     |         7 |       25 |        6.0 |   39.0 |    24.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                               | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | A stale dialog callback from a canceled opening can write into a newly reopened draft because one shared open boolean guards every opening | packages/labkit/src/controls/DraftDialogRow.tsx:37                  |     1 |     5 | medium   |
| D2  | Matrix color cells that can't be cleared use an RGB-only input that keeps the previous alpha, so opacity can't be edited from the matrix   | packages/labkit/src/controls/MatrixCell.tsx:159                     |     1 |     3 | medium   |
| D3  | An alias that points at an action group or static text renders as a control with nothing wired to it                                       | packages/labkit/src/controls/ControlRow.tsx:115 (ControlRow)        |     2 |     3 | medium   |
| D4  | A disabled curve row drops the disabled reason the leaf supplies                                                                           | packages/labkit/src/controls/CurveRow.tsx:33 (CurveRow)             |     2 |     2 | low      |
| D5  | Matrix cells don't pass on the sibling values an encoding needs                                                                            | packages/labkit/src/controls/MatrixCell.tsx:63 (MatrixCell)         |     2 |     4 | medium   |
| D6  | Matrix switches and swatches write to values that are read-only                                                                            | packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)         |     2 |     4 | medium   |
| D7  | Matrix enum editors ignore custom renderers and dialogs                                                                                    | packages/labkit/src/controls/MatrixEditor.tsx:62 (MatrixEditor)     |     2 |     4 | medium   |
| D8  | Boolean and color matrix cells ignore the row summary                                                                                      | packages/labkit/src/controls/MatrixCell.tsx:123 (MatrixCell)        |     2 |     4 | medium   |
| D9  | An alias's own dialog is never opened; it gets skipped                                                                                     | packages/labkit/src/controls/ControlRow.tsx:111 (ControlRow)        |     2 |     4 | medium   |
| D10 | An alias to an external action loses that action's pressed state                                                                           | packages/labkit/src/controls/ControlRow.tsx:185 (ActionRow)         |     2 |     4 | medium   |
| D11 | An open non-enum matrix editor can keep using a schema leaf that has since been replaced                                                   | packages/labkit/src/controls/MatrixEditor.tsx:78 (MatrixEditor)     |     2 |     4 | medium   |
| D12 | Matrix cell buttons hide their current value from screen readers                                                                           | packages/labkit/src/controls/MatrixCell.tsx:115 (MatrixCell)        |     3 |     1 | medium   |
| D13 | Inline matrix switches and swatches ignore a leaf's custom boolean or color editor                                                         | packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)         |     3 |     1 | medium   |
| D14 | Conditional fields of an external compound alias stay frozen while the draft is edited                                                     | packages/labkit/src/controls/ControlRow.tsx:115 (ControlRow)        |     4 |     1 | medium   |
| D15 | An open draft can still commit after its row becomes disabled                                                                              | packages/labkit/src/controls/DraftDialogRow.tsx:47 (DraftDialogRow) |     4 |     1 | medium   |
| D16 | Matrix numeric summaries round typed decimal values to integers, so a cell shows the wrong value                                           | packages/labkit/src/controls/MatrixCell.tsx:21 (summaryOf)          |     5 |     1 | medium   |
| D17 | Matrix cells remain interactive inside a disabled UI scope.                                                                                | packages/labkit/src/controls/MatrixCell.tsx:76 (MatrixCell)         |     6 |     1 | medium   |
| D18 | Alt-click can write to a read-only matrix value.                                                                                           | packages/labkit/src/controls/MatrixCell.tsx:90 (MatrixCell)         |     6 |     1 | medium   |
| D19 | The matrix enum editor omits the leaf's description.                                                                                       | packages/labkit/src/controls/MatrixEditor.tsx:66 (MatrixEditor)     |     6 |     1 | low      |
| D20 | An asynchronous draft writer can modify the draft after the dialog becomes disabled.                                                       | packages/labkit/src/controls/DraftDialogRow.tsx:43 (DraftDialogRow) |     6 |     1 | medium   |
| D21 | A delayed first draft update can overwrite a newer value.                                                                                  | packages/labkit/src/controls/DraftDialogRow.tsx:43 (DraftDialogRow) |     6 |     1 | medium   |
| D22 | The two curve reset controls can restore different curves.                                                                                 | packages/labkit/src/controls/CurveRow.tsx:46 (CurveRow)             |     6 |     1 | low      |
| D23 | ControlPanel ignores the block annotation on a built-in leaf.                                                                              | packages/labkit/src/controls/ControlRow.tsx:321 (LeafRow)           |     6 |     1 | low      |
| D24 | A compound readout opens an editor that allows writes.                                                                                     | packages/labkit/src/controls/ControlRow.tsx:277 (LeafRow)           |     6 |     1 | medium   |
| D25 | A disabled matrix cell omits the reason its condition disabled it.                                                                         | packages/labkit/src/controls/MatrixCell.tsx:111 (MatrixCell)        |     6 |     1 | low      |
