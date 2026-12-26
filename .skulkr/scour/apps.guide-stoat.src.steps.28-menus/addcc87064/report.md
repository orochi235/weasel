# apps.guide-stoat.src.steps.28-menus: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.28-menus` (10 files, 2499 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.42, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.42. `skulkr scour report apps.guide-stoat.src.steps.28-menus` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.29 |    $0.04 |     1.5 |
|   2 | codex     |        8 |   4 |       12 |   8 |   4 |       16.0 |    4.0 |    25.0% | $0.45 |    $0.06 |     1.6 |
|   3 | codex     |       11 |   4 |       16 |   8 |   5 |       20.3 |    4.3 |    18.2% | $0.47 |    $0.08 |     1.8 |
|   4 | codex     |       10 |   3 |       19 |   9 |   5 |       25.1 |    6.1 |    17.8% | $0.45 |    $0.09 |     1.9 |
|   5 | codex     |        5 |   2 |       21 |  11 |   3 |       37.1 |   16.1 |    23.0% | $0.40 |    $0.10 |     1.4 |
|   6 | codex     |       10 |   2 |       23 |  10 |   5 |       31.3 |    8.3 |    16.0% | $0.40 |    $0.11 |     1.7 |
|   7 | carryover |        2 |   2 |       25 |  12 |   5 |       37.3 |   12.3 |    19.5% | $0.18 |    $0.11 |     0.4 |
|   8 | codex     |        4 |   4 |       29 |  16 |   5 |       51.4 |   22.4 |    25.3% | $0.48 |    $0.11 |     2.1 |
|   9 | codex     |        3 |   2 |       31 |  17 |   6 |       52.4 |   21.4 |    25.6% | $0.51 |    $0.12 |     2.4 |
|  10 | codex     |        3 |   0 |       31 |  15 |   7 |       45.5 |   14.5 |    21.2% | $0.49 |    $0.13 |     2.3 |
|  11 | codex     |        3 |   1 |       32 |  16 |   6 |       51.4 |   19.4 |    22.2% | $0.54 |    $0.15 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        2 |          – |      – |        – |       – |
| codex             | Chao2     |         4 |        7 |        9.3 |    2.3 |    26.4% |       – |
| all sources       | Chao2     |        11 |       32 |       11.0 |   60.0 |    65.2% |       – |
| codex × carryover | Chapman   |         – |       32 |       92.0 |   60.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                                | first | codex | carryover | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Add box allows insertion into a locked lane                                                                                                                                     | apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)                          |     1 |     5 |         0 | medium   |
| D2  | Recolor fails for the entire document when any box is locked                                                                                                                    | apps/guide-stoat/src/steps/28-menus/edits.ts:59 (recolor)                            |     1 |     4 |         0 | medium   |
| D3  | Start's color slider attempts to write through a lock                                                                                                                           | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:232 (StoatEditor)                      |     1 |     5 |         0 | medium   |
| D4  | Selecting a locked or hidden box in the list clears the current selection                                                                                                       | apps/guide-stoat/src/steps/28-menus/SelectionList.tsx:76 (SelectionList)             |     1 |     1 |         0 | medium   |
| D5  | Drawn boxes and stencils ignore the entered group                                                                                                                               | apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)                     |     1 |     4 |         0 | medium   |
| D6  | Drawing and stencil insertion still accept input when the boxes layer is locked                                                                                                 | apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:41 (BoxInsert)                     |     1 |     2 |         0 | medium   |
| D7  | A connector reverses direction when its boxes overlap                                                                                                                           | apps/guide-stoat/src/steps/28-menus/link.ts:34 (endsOf)                              |     1 |     3 |         0 | medium   |
| D8  | A slow earlier Open can overwrite the document opened by a later Open                                                                                                           | apps/guide-stoat/src/steps/28-menus/file.ts:29 (openFromFile)                        |     1 |     2 |         0 | medium   |
| D9  | Start's color slider reports blue for fills outside its palette                                                                                                                 | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)                      |     2 |     5 |         0 | medium   |
| D10 | The 100% zoom command resets the page position                                                                                                                                  | apps/guide-stoat/src/steps/28-menus/commands.ts:76 (commandsOf)                      |     2 |     3 |         0 | medium   |
| D11 | Canceling a color drag can replace Start's custom fill with blue instead of restoring it                                                                                        | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:236 (StoatEditor)                      |     2 |     2 |         0 | medium   |
| D12 | Hiding a page leaves its paper and caption visible                                                                                                                              | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:111 (StoatEditor)                      |     2 |     3 |         0 | medium   |
| D13 | Add page remains enabled when the page run is locked                                                                                                                            | apps/guide-stoat/src/steps/28-menus/commands.ts:86 (commandsOf)                      |     3 |     1 |         0 | medium   |
| D14 | The overview is clipped at an allowed sidebar width                                                                                                                             | apps/guide-stoat/src/steps/28-menus/Stoat.css:63 (.stoat-side)                       |     3 |     1 |         0 | medium   |
| D15 | Opening another document leaves the previous document's last history step on screen                                                                                             | apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx:15 (HistoryPanel)               |     3 |     1 |         0 | low      |
| D16 | A mixed selection gets different context commands depending on which member is clicked                                                                                          | apps/guide-stoat/src/steps/28-menus/menus.ts:29 (CONTEXT_MENUS)                      |     3 |     1 |         0 | low      |
| D17 | Move group and Turn group accept an unrelated node with the opening group's ID                                                                                                  | apps/guide-stoat/src/steps/28-menus/commands.ts:44 (canPoseGroup)                    |     4 |     1 |         0 | low      |
| D18 | Snap to other boxes leaves connection-center snapping enabled                                                                                                                   | apps/guide-stoat/src/steps/28-menus/connect.ts:67 (connectAction)                    |     4 |     1 |         0 | low      |
| D19 | A second touch can erase the first stencil carry's ghost                                                                                                                        | apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:47 (StencilPalette)           |     4 |     1 |         0 | low      |
| D20 | Resizing a box through the overview bypasses Stoat's minimum box size                                                                                                           | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:301 (StoatEditor)                      |     5 |     2 |         0 | medium   |
| D21 | Open accepts a file whose node data is invalid, which then crashes the Stoat renderer                                                                                           | apps/guide-stoat/src/steps/28-menus/file.ts:28 (openFromFile)                        |     5 |     2 |         0 | medium   |
| D22 | A picture covering a box prevents a connection even when the endpoint snaps to the box                                                                                          | apps/guide-stoat/src/steps/28-menus/connect.ts:58 (connectAction)                    |     6 |     1 |         0 | medium   |
| D23 | The layout cannot fit its panels in a narrow host                                                                                                                               | apps/guide-stoat/src/steps/28-menus/Stoat.css:88 (.stoat-main)                       |     6 |     1 |         0 | medium   |
| D24 | A modified click, or a drag with a modifier outside the snap roles, on the connection handle is claimed and dropped because the handle's bindings do not accept those modifiers | apps/guide-stoat/src/steps/28-menus/connect.ts:116 (connection handle click binding) |     7 |     0 |         1 | low      |
| D25 | A connection dropped on a touching or overlapping box writes an undrawn, unpickable link to the document                                                                        | apps/guide-stoat/src/steps/28-menus/connect.ts:84 (connectAction onEnd)              |     7 |     0 |         1 | medium   |
| D26 | Unmounting after Escape leaves the stencil's release listener active                                                                                                            | apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:78 (StencilPalette)           |     8 |     4 |         0 | low      |
| D27 | Next page can take the user to a hidden page                                                                                                                                    | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:169 (StoatEditor)                      |     8 |     1 |         0 | medium   |
| D28 | Paste chosen from the menu bar by keyboard can land at the mouse pointer                                                                                                        | apps/guide-stoat/src/steps/28-menus/clipboard.ts:40 (useStoatClipboard)              |     8 |     1 |         0 | low      |
| D29 | The stencil drop preview promises an insertion when the boxes layer is locked                                                                                                   | apps/guide-stoat/src/steps/28-menus/stencilDrop.ts:22 (dropStencilAction)            |     8 |     3 |         0 | medium   |
| D30 | Alternating Edit → Paste and the paste shortcut stacks identical copies at the same position                                                                                    | apps/guide-stoat/src/steps/28-menus/Stoat.tsx:144 (StoatEditor)                      |     9 |     2 |         0 | medium   |
| D31 | Arrange keys can edit the selection during a move, whose release then commits using the old poses                                                                               | apps/guide-stoat/src/steps/28-menus/arrange.ts:10 (ARRANGE)                          |     9 |     1 |         0 | medium   |
| D32 | A short press released outside a stencil button still inserts the stencil                                                                                                       | apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:71 (StencilPalette)           |    11 |     1 |         0 | low      |
