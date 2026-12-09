# labkit.controls.fields: saturation

Repeated blind reviews of the area `labkit.controls.fields` (12 files, 1010 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.67). The next defect should cost about $0.73. `skulkr scour report labkit.controls.fields` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | codex  |        9 |   7 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.57 |    $0.09 |     3.0 |
|   3 | codex  |        9 |   1 |       10 |   3 |   6 |       10.5 |    0.5 |     5.6% | $0.60 |    $0.14 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       10 |       10.7 |    0.7 |     7.5% |       – |
| all sources | Chao2     |         4 |       10 |        3.0 |    0.7 |     7.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                 | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Matrix popover Clear and Inherit buttons can write null or AUTO after the cell becomes disabled                                             | packages/labkit/src/controls/MatrixPopover.tsx:72                     |     2 |     2 | medium   |
| D2  | Cancel in a custom dialog leaves auto-state changes in effect because the body gets the live setAuto callback instead of a draft-backed one | packages/labkit/src/controls/inDialog.tsx:154                         |     1 |     3 | medium   |
| D3  | A paired slider's typed number input uses the slider's write policy instead of its own                                                      | packages/labkit/src/controls/fields.tsx:161 (BareControl)             |     2 |     2 | medium   |
| D4  | Custom row updates drop the sibling values the callback accepted                                                                            | packages/labkit/src/controls/labSource.ts:181 (labRowContext)         |     2 |     2 | medium   |
| D5  | A unit-bearing number's dialog summary rounds away digits its editor shows                                                                  | packages/labkit/src/controls/inDialog.tsx:40 (numberText)             |     2 |     2 | low      |
| D6  | A dialog's default summary throws when the value is an object containing a bigint                                                           | packages/labkit/src/controls/inDialog.tsx:30 (summarizeValue)         |     2 |     2 | low      |
| D7  | The lab config source leaves the overlay schema out of the shared reset policy                                                              | packages/labkit/src/controls/labSource.ts:84 (createLabConfigSource)  |     2 |     2 | medium   |
| D8  | Resetting the root issues a separate write for every changed leaf                                                                           | packages/labkit/src/controls/labSource.ts:102 (createLabConfigSource) |     2 |     1 | low      |
| D9  | Resetting a group can pin a read-only auto value as an explicit setting                                                                     | packages/labkit/src/controls/labSource.ts:112 (createLabConfigSource) |     2 |     1 | medium   |
| D10 | Matrix cells leave out the sibling values that encoded controls need                                                                        | packages/labkit/src/controls/MatrixRow.tsx:79 (MatrixRow)             |     3 |     1 | medium   |
