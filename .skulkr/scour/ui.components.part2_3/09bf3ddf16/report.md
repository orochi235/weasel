# ui.components.part2_3: saturation

Repeated blind reviews of the area `ui.components.part2_3` (13 files, 1085 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report ui.components.part2_3` rewrites this file from the ledger.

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
|   8 | codex  |        1 |   0 |       10 |   6 |   2 |       17.9 |    7.9 |    30.4% | $0.01 |    $0.54 |     0.1 |
|   9 | codex  |        9 |   7 |       17 |  12 |   2 |       49.0 |   32.0 |    42.7% | $0.17 |    $0.33 |     1.5 |
|  10 | codex  |       10 |   5 |       22 |  12 |   7 |       31.3 |    9.3 |    28.0% | $0.27 |    $0.27 |     2.0 |
|  11 | codex  |       11 |   5 |       27 |  16 |   4 |       56.1 |   29.1 |    31.1% | $0.20 |    $0.22 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        11 |       27 |       11.0 |   29.8 |    52.4% |       – |
| claude × codex | Chapman   |         – |       27 |       56.8 |   29.8 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                   | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A contained Dialog focuses its first button on open, where the portaled Dialog focuses the dialog itself                                            | packages/ui/src/components/Dialog/ContainedModal.tsx:133 (ContainedModal)               |     1 |      1 |     0 | medium   |
| D2  | A contained Dialog drops `isEntering`/`isExiting` without warning: the CSS pins its opacity at 1                                                    | packages/ui/src/components/Dialog/Dialog.module.css:24 (.overlay[data-contained])       |     1 |      5 |     0 | low      |
| D3  | `columns="auto"` collapses the list to zero width inside any shrink-to-fit parent                                                                   | packages/ui/src/components/DetailList/DetailList.module.css:15 (.frame)                 |     1 |      2 |     3 | medium   |
| D4  | A contained modal traps focus for the whole document but inerts only its root, so controls outside the root can be clicked but can never keep focus | packages/ui/src/components/Dialog/ContainedModal.tsx:134 (ContainedModal)               |     2 |      1 |     0 | medium   |
| D5  | DetailRow treats a false or empty-string child as a value, so a conditional value renders a blank row instead of the placeholder                    | packages/ui/src/components/DetailList/DetailList.tsx:96 (DetailRow)                     |     4 |      3 |     0 | low      |
| D6  | Text cells holding decimals or negative numbers sort in the wrong order under the text collator                                                     | packages/ui/src/components/DataGrid/rowSort.ts:16 (compareCells)                        |     5 |      1 |     1 | medium   |
| D7  | An empty-string cell sorts first, while a null cell always sorts last                                                                               | packages/ui/src/components/DataGrid/rowSort.ts:13 (unplaced)                            |     5 |      1 |     0 | low      |
| D8  | A graded row with no value still draws its grade dot, leaving color as the only signal                                                              | packages/ui/src/components/DetailList/DetailList.tsx:103 (DetailRow)                    |     5 |      1 |     0 | low      |
| D9  | A dismissable contained Dialog closes on a press anywhere outside its root, and that press still reaches the live page underneath                   | packages/ui/src/components/Dialog/ContainedModal.tsx:112 (ContainedModal, useOverlay)   |     7 |      1 |     1 | medium   |
| D10 | `--wzl-dialog-left` is applied as `inset-inline-start`, so on a right-to-left page it offsets the box from the right edge                           | packages/ui/src/components/Dialog/Dialog.module.css:34 (.overlay > .modal)              |     7 |      1 |     0 | low      |
| D11 | The default DataGrid column accessor skips inherited getters.                                                                                       | packages/ui/src/components/DataGrid/rowSort.ts:10 (valueOf)                             |     9 |      0 |     3 | medium   |
| D12 | DetailList’s automatic figures layout can overflow an inspector rail.                                                                               | packages/ui/src/components/DetailList/DetailList.module.css:21 (.list)                  |     9 |      0 |     2 | medium   |
| D13 | Two contained dialogs opened in the same render make each other inert.                                                                              | packages/ui/src/components/Dialog/ContainedModal.tsx:76 (inertOutside)                  |     9 |      0 |     3 | medium   |
| D14 | An open contained dialog retains removed background elements and leaves them inert after reparenting.                                               | packages/ui/src/components/Dialog/ContainedModal.tsx:81 (inertOutside)                  |     9 |      0 |     3 | medium   |
| D15 | An inline Dialog can render a close button that does nothing.                                                                                       | packages/ui/src/components/Dialog/Dialog.tsx:117 (Dialog)                               |     9 |      0 |     1 | low      |
| D16 | A short dialog viewport can make footer actions unreachable by scrolling.                                                                           | packages/ui/src/components/Dialog/Dialog.module.css:254 (.header, .footer)              |     9 |      0 |     3 | medium   |
| D17 | A long unbroken dialog title can push the close button outside the modal.                                                                           | packages/ui/src/components/Dialog/Dialog.module.css:263 (.title)                        |     9 |      0 |     1 | medium   |
| D18 | Explicitly centering a dialog removes its maximum width and height constraints.                                                                     | packages/ui/src/components/Dialog/Dialog.module.css:46 (modal max-width and max-height) |    10 |      0 |     2 | medium   |
| D19 | The DetailList story displays stale action metadata.                                                                                                | packages/ui/src/components/DetailList/DetailList.stories.tsx:25 (rows)                  |    10 |      0 |     1 | low      |
| D20 | The DetailList story's source button does nothing when pressed.                                                                                     | packages/ui/src/components/DetailList/DetailList.stories.tsx:25 (rows)                  |    10 |      0 |     1 | low      |
| D21 | The dialog's documented custom header scrolls away with the body.                                                                                   | packages/ui/src/components/Dialog/Dialog.tsx:99 (Dialog)                                |    10 |      0 |     1 | low      |
| D22 | Pressing the read-only story's action button has no observable effect.                                                                              | packages/ui/src/components/Disabled/Disabled.stories.tsx:25 (Controls)                  |    10 |      0 |     1 | low      |
| D23 | A figure row can overflow a text list even when its label can give it room.                                                                         | packages/ui/src/components/DetailList/DetailList.module.css:3 (.list)                   |    11 |      0 |     1 | medium   |
| D24 | A wide footer can push dialog actions beyond the viewport.                                                                                          | packages/ui/src/components/Dialog/Dialog.module.css:287 (.footer)                       |    11 |      0 |     1 | medium   |
| D25 | Mounting an inline dialog preview can steal keyboard focus.                                                                                         | packages/ui/src/components/Dialog/Dialog.tsx:116 (Dialog)                               |    11 |      0 |     1 | medium   |
| D26 | The grade dot shifts a detail row's baseline away from its value text.                                                                              | packages/ui/src/components/DetailList/DetailList.module.css:54 (.value)                 |    11 |      0 |     1 | low      |
| D27 | A dialog's accessible description never reaches the dialog element.                                                                                 | packages/ui/src/components/Dialog/Dialog.tsx:162 (Dialog)                               |    11 |      0 |     1 | medium   |
