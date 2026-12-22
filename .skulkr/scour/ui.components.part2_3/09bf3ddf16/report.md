# ui.components.part2_3: saturation

Repeated blind reviews of the area `ui.components.part2_3` (10 files, 1085 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report ui.components.part2_3` rewrites this file from the ledger.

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
|  12 | codex  |        7 |   7 |       34 |  23 |   4 |       94.6 |   60.6 |    39.8% | $0.28 |    $0.19 |     1.2 |
|  13 | codex  |        7 |   0 |       34 |  16 |  11 |       44.7 |   10.7 |    22.8% | $0.30 |    $0.19 |     1.3 |
|  14 | codex  |        7 |   2 |       36 |  18 |   6 |       61.1 |   25.1 |    24.5% | $0.31 |    $0.19 |     1.4 |
|  15 | codex  |        8 |   1 |       37 |  19 |   4 |       79.1 |   42.1 |    23.6% | $0.28 |    $0.19 |     1.5 |
|  16 | codex  |        8 |   2 |       39 |  21 |   4 |       90.7 |   51.7 |    23.8% | $0.28 |    $0.19 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       12 |       20.0 |    8.0 |    12.0% |       – |
| all sources    | Chao2     |        16 |       39 |       16.0 |   51.7 |    23.8% |       – |
| claude × codex | Chapman   |         – |       39 |       89.8 |   50.8 |        – |       3 |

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
| D28 | Mixing formatted-number strings and plain strings makes the text comparison intransitive, so sorting can hit a cycle                                | packages/ui/src/components/DataGrid/rowSort.ts:41 (compareText)                         |    12 |      0 |     5 | medium   |
| D29 | Localized decimal strings are not recognized as formatted numbers, so they sort by their digits instead of their value                              | packages/ui/src/components/DataGrid/rowSort.ts:28 (formattedNumber)                     |    12 |      0 |     4 | medium   |
| D30 | Two-up sizing stops tracking the list after a title is added or removed                                                                             | packages/ui/src/components/DetailList/useTwoUp.ts:29 (useTwoUp)                         |    12 |      0 |     5 | medium   |
| D31 | The two-up fit test is not rerun when labels change while the list's width and height stay the same                                                 | packages/ui/src/components/DetailList/useTwoUp.ts:42 (useTwoUp)                         |    12 |      0 |     5 | medium   |
| D32 | The two-up fit test ignores unbreakable figure content wider than the minimum width, so two-up can be chosen where it does not fit                  | packages/ui/src/components/DetailList/useTwoUp.ts:16 (twoPairWidth)                     |    12 |      0 |     4 | medium   |
| D33 | An element inserted before the contained modal after it opens can leave an underlying overlay interactive instead of inert                          | packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)                  |    12 |      0 |     5 | medium   |
| D34 | The contained modal's Tab cycling moves focus even when a control inside it has already handled the Tab key                                         | packages/ui/src/components/Dialog/ContainedModal.tsx:108 (CyclingBox)                   |    12 |      0 |     4 | medium   |
| D35 | Block figures can overflow a narrow detail list                                                                                                     | packages/ui/src/components/DetailList/DetailList.module.css:79 (.figures)               |    14 |      0 |     1 | medium   |
| D36 | Content added to the frame after a contained modal opens is left active instead of inert                                                            | packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)                  |    14 |      0 |     1 | low      |
| D37 | Sorting a default boolean column throws                                                                                                             | packages/ui/src/components/DataGrid/rowSort.ts:13 (propertyOf)                          |    15 |      0 |     1 | medium   |
| D38 | The DetailList story's copy example can reject without giving any feedback                                                                          | packages/ui/src/components/DetailList/DetailList.stories.tsx:31 (rows)                  |    16 |      0 |     1 | low      |
| D39 | The dialog body can collapse out of reach in a shallow dialog                                                                                       | packages/ui/src/components/Dialog/Dialog.module.css:319 (.body)                         |    16 |      0 |     1 | medium   |
