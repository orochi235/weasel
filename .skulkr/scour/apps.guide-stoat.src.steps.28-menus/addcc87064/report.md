# apps.guide-stoat.src.steps.28-menus: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.28-menus` (40 files, 2499 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report apps.guide-stoat.src.steps.28-menus` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.29 |    $0.04 |     1.5 |
|   2 | codex  |        8 |   4 |       12 |   8 |   4 |       16.0 |    4.0 |    25.0% | $0.45 |    $0.06 |     1.6 |
|   3 | codex  |       11 |   4 |       16 |   8 |   5 |       20.3 |    4.3 |    18.2% | $0.47 |    $0.08 |     1.8 |
|   4 | codex  |       10 |   3 |       19 |   9 |   5 |       25.1 |    6.1 |    17.8% | $0.45 |    $0.09 |     1.9 |
|   5 | codex  |        5 |   2 |       21 |  11 |   3 |       37.1 |   16.1 |    23.0% | $0.40 |    $0.10 |     1.4 |
|   6 | codex  |       10 |   2 |       23 |  10 |   5 |       31.3 |    8.3 |    16.0% | $0.40 |    $0.11 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         6 |       23 |        6.0 |    8.3 |    16.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                   | where                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Add box allows insertion into a locked lane                                              | apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)                |     1 |     5 | medium   |
| D2  | Recolor fails for the entire document when any box is locked                             | apps/guide-stoat/src/steps/28-menus/edits.ts:59 (recolor)                  |     1 |     4 | medium   |
| D3  | Start's color slider attempts to write through a lock                                    | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:232 (StoatEditor)            |     1 |     5 | medium   |
| D4  | Selecting a locked or hidden box in the list clears the current selection                | apps/guide-stoat/src/steps/28-menus/SelectionList.tsx:76 (SelectionList)   |     1 |     1 | medium   |
| D5  | Drawn boxes and stencils ignore the entered group                                        | apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)           |     1 |     4 | medium   |
| D6  | Drawing and stencil insertion still accept input when the boxes layer is locked          | apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:41 (BoxInsert)           |     1 |     2 | medium   |
| D7  | A connector reverses direction when its boxes overlap                                    | apps/guide-stoat/src/steps/28-menus/link.ts:34 (endsOf)                    |     1 |     3 | medium   |
| D8  | A slow earlier Open can overwrite the document opened by a later Open                    | apps/guide-stoat/src/steps/28-menus/file.ts:29 (openFromFile)              |     1 |     2 | medium   |
| D9  | Start's color slider reports blue for fills outside its palette                          | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)            |     2 |     5 | medium   |
| D10 | The 100% zoom command resets the page position                                           | apps/guide-stoat/src/steps/28-menus/commands.ts:76 (commandsOf)            |     2 |     3 | medium   |
| D11 | Canceling a color drag can replace Start's custom fill with blue instead of restoring it | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:236 (StoatEditor)            |     2 |     2 | medium   |
| D12 | Hiding a page leaves its paper and caption visible                                       | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:111 (StoatEditor)            |     2 |     3 | medium   |
| D13 | Add page remains enabled when the page run is locked                                     | apps/guide-stoat/src/steps/28-menus/commands.ts:86 (commandsOf)            |     3 |     1 | medium   |
| D14 | The overview is clipped at an allowed sidebar width                                      | apps/guide-stoat/src/steps/28-menus/Stoat.css:63 (.stoat-side)             |     3 |     1 | medium   |
| D15 | Opening another document leaves the previous document's last history step on screen      | apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx:15 (HistoryPanel)     |     3 |     1 | low      |
| D16 | A mixed selection gets different context commands depending on which member is clicked   | apps/guide-stoat/src/steps/28-menus/menus.ts:29 (CONTEXT_MENUS)            |     3 |     1 | low      |
| D17 | Move group and Turn group accept an unrelated node with the opening group's ID           | apps/guide-stoat/src/steps/28-menus/commands.ts:44 (canPoseGroup)          |     4 |     1 | low      |
| D18 | Snap to other boxes leaves connection-center snapping enabled                            | apps/guide-stoat/src/steps/28-menus/connect.ts:67 (connectAction)          |     4 |     1 | low      |
| D19 | A second touch can erase the first stencil carry's ghost                                 | apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:47 (StencilPalette) |     4 |     1 | low      |
| D20 | Resizing a box through the overview bypasses Stoat's minimum box size                    | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:301 (StoatEditor)            |     5 |     2 | medium   |
| D21 | Open accepts a file whose node data is invalid, which then crashes the Stoat renderer    | apps/guide-stoat/src/steps/28-menus/file.ts:28 (openFromFile)              |     5 |     2 | medium   |
| D22 | A picture covering a box prevents a connection even when the endpoint snaps to the box   | apps/guide-stoat/src/steps/28-menus/connect.ts:58 (connectAction)          |     6 |     1 | medium   |
| D23 | The layout cannot fit its panels in a narrow host                                        | apps/guide-stoat/src/steps/28-menus/Stoat.css:88 (.stoat-main)             |     6 |     1 | medium   |
