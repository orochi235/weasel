# ui.components.part2_3: saturation

Repeated blind reviews of the area `ui.components.part2_3` (13 files, 1085 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.76. `skulkr scour report ui.components.part2_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.83 |    $0.28 |     2.7 |
|   2 | claude |        2 |   1 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $1.00 |    $0.46 |     2.7 |
|   3 | claude |        2 |   0 |        4 |   2 |   1 |        4.3 |    0.3 |    19.0% | $0.90 |    $0.68 |     2.5 |
|   4 | claude |        1 |   1 |        5 |   3 |   1 |        6.1 |    1.1 |    30.7% | $0.76 |    $0.70 |     2.6 |
|   5 | claude |        3 |   3 |        8 |   6 |   1 |       14.0 |    6.0 |    50.3% | $0.69 |    $0.52 |     2.6 |
|   6 | claude |        2 |   0 |        8 |   5 |   2 |       13.2 |    5.2 |    33.2% | $0.57 |    $0.59 |     2.4 |
|   7 | claude |        4 |   2 |       10 |   7 |   1 |       19.0 |    9.0 |    39.3% | $0.63 |    $0.54 |     6.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |       10 |        7.0 |    9.0 |    39.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                 | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A contained Dialog focuses its first button on open, where the portaled Dialog focuses the dialog itself                                            | packages/ui/src/components/Dialog/ContainedModal.tsx:133 (ContainedModal)             |     1 |      1 | medium   |
| D2  | A contained Dialog drops `isEntering`/`isExiting` without warning: the CSS pins its opacity at 1                                                    | packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])     |     1 |      5 | low      |
| D3  | `columns="auto"` collapses the list to zero width inside any shrink-to-fit parent                                                                   | packages/ui/src/components/DetailList/DetailList.module.css:15 (.frame)               |     1 |      2 | low      |
| D4  | A contained modal traps focus for the whole document but inerts only its root, so controls outside the root can be clicked but can never keep focus | packages/ui/src/components/Dialog/ContainedModal.tsx:134 (ContainedModal)             |     2 |      1 | medium   |
| D5  | DetailRow treats a false or empty-string child as a value, so a conditional value renders a blank row instead of the placeholder                    | packages/ui/src/components/DetailList/DetailList.tsx:96 (DetailRow)                   |     4 |      3 | low      |
| D6  | Text cells holding decimals or negative numbers sort in the wrong order under the text collator                                                     | packages/ui/src/components/DataGrid/rowSort.ts:16 (compareCells)                      |     5 |      1 | medium   |
| D7  | An empty-string cell sorts first, while a null cell always sorts last                                                                               | packages/ui/src/components/DataGrid/rowSort.ts:13 (unplaced)                          |     5 |      1 | low      |
| D8  | A graded row with no value still draws its grade dot, leaving color as the only signal                                                              | packages/ui/src/components/DetailList/DetailList.tsx:103 (DetailRow)                  |     5 |      1 | low      |
| D9  | A dismissable contained Dialog closes on a press anywhere outside its root, and that press still reaches the live page underneath                   | packages/ui/src/components/Dialog/ContainedModal.tsx:112 (ContainedModal, useOverlay) |     7 |      1 | low      |
| D10 | `--wzl-dialog-left` is applied as `inset-inline-start`, so on a right-to-left page it offsets the box from the right edge                           | packages/ui/src/components/Dialog/Dialog.module.css:34 (.overlay > .modal)            |     7 |      1 | low      |
