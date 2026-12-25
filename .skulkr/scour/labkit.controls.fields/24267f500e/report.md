# labkit.controls.fields: saturation

Repeated blind reviews of the area `labkit.controls.fields` (12 files, 1010 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.85). The next defect should cost about $0.13. `skulkr scour report labkit.controls.fields` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | codex  |        9 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.57 |    $0.10 |     3.0 |
|   3 | codex  |        9 |   1 |        9 |   3 |   5 |        9.6 |    0.6 |     7.0% | $0.60 |    $0.16 |     2.3 |
|   4 | codex  |       10 |   9 |       18 |  12 |   5 |       28.8 |   10.8 |    37.6% | $0.40 |    $0.10 |     1.9 |
|   5 | codex  |        6 |   0 |       18 |   6 |  11 |       19.3 |    1.3 |    10.1% | $0.39 |    $0.12 |     1.7 |
|   6 | codex  |        6 |   0 |       18 |   4 |   9 |       18.7 |    0.7 |     5.7% | $0.31 |    $0.14 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        9 |        9.1 |    0.1 |     1.0% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |    0.9 |     6.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Matrix popover Clear and Inherit buttons can write null or AUTO after the cell becomes disabled                                             | packages/labkit/src/controls/MatrixPopover.tsx:72                                                                                  |     2 |     2 | medium   |
| D2  | Cancel in a custom dialog leaves auto-state changes in effect because the body gets the live setAuto callback instead of a draft-backed one | packages/labkit/src/controls/inDialog.tsx:154                                                                                      |     1 |     3 | medium   |
| D3  | A paired slider's typed number input uses the slider's write policy instead of its own                                                      | packages/labkit/src/controls/fields.tsx:161 (BareControl)                                                                          |     2 |     3 | medium   |
| D4  | Custom row updates drop the sibling values the callback accepted                                                                            | packages/labkit/src/controls/labSource.ts:181 (labRowContext)                                                                      |     2 |     2 | medium   |
| D5  | A unit-bearing number's dialog summary rounds away digits its editor shows                                                                  | packages/labkit/src/controls/inDialog.tsx:40 (numberText)                                                                          |     2 |     2 | low      |
| D6  | A dialog's default summary throws when the value is an object containing a bigint                                                           | packages/labkit/src/controls/inDialog.tsx:30 (summarizeValue)                                                                      |     2 |     2 | low      |
| D7  | The lab config source leaves the overlay schema out of the shared reset policy                                                              | packages/labkit/src/controls/labSource.ts:84 (createLabConfigSource)                                                               |     2 |     2 | medium   |
| D8  | Resetting the root issues a separate write for every changed leaf                                                                           | packages/labkit/src/controls/labSource.ts:102 (createLabConfigSource)                                                              |     2 |     1 | low      |
| D9  | Resetting a group can pin a read-only auto value as an explicit setting                                                                     | packages/labkit/src/controls/labSource.ts:112 (createLabConfigSource)                                                              |     2 |     1 | medium   |
| D10 | Matrix cells leave out the sibling values that encoded controls need                                                                        | packages/labkit/src/controls/MatrixRow.tsx:79 (MatrixRow)                                                                          |     3 |     1 | medium   |
| D11 | Group reset offers to reset an alias target that the reset will then skip                                                                   | packages/labkit/src/controls/ResetGroup.tsx:21 (ResetGroup), packages/labkit/src/controls/labSource.ts:108 (createLabConfigSource) |     4 |     3 | medium   |
| D12 | The open matrix editor uses the old inheritance position after a column reorder                                                             | packages/labkit/src/controls/MatrixPopover.tsx:96 (MatrixDialog), packages/labkit/src/controls/MatrixRow.tsx:75 (MatrixRow)        |     4 |     1 | medium   |
| D13 | Draft dialog bodies can reset the live setting before Done is pressed                                                                       | packages/labkit/src/controls/inDialog.tsx:166 (inDialog)                                                                           |     4 |     3 | medium   |
| D14 | Pinning through the lab config source writes an encoded option into storage                                                                 | packages/labkit/src/controls/labSource.ts:96 (createLabConfigSource)                                                               |     4 |     3 | medium   |
| D15 | A matrix alias to a field picker shows the raw path until opened                                                                            | packages/labkit/src/controls/MatrixRow.tsx:77 (MatrixRow), packages/labkit/src/controls/MatrixSlot.tsx:54 (MatrixSlot)             |     4 |     2 | medium   |
| D16 | A dialog draft keeps the original value's unset flag after the draft changes                                                                | packages/labkit/src/controls/inDialog.tsx:166 (inDialog)                                                                           |     4 |     2 | medium   |
| D17 | Dialog updates lose the sibling values that are available in row updates                                                                    | packages/labkit/src/controls/inDialog.tsx:171 (inDialog)                                                                           |     4 |     2 | medium   |
| D18 | Resetting several paths through the lab config source creates several undo steps                                                            | packages/labkit/src/controls/labSource.ts:104 (createLabConfigSource)                                                              |     4 |     3 | medium   |
| D19 | A lab source misses the over schema already carried by its resolved schema                                                                  | packages/labkit/src/controls/labSource.ts:64 (createLabConfigSource)                                                               |     4 |     2 | medium   |
