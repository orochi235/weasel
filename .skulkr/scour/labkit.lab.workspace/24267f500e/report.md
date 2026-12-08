# labkit.lab.workspace: saturation

Repeated blind reviews of the area `labkit.lab.workspace` (18 files, 1281 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.8%). The next defect should cost about $0.14. `skulkr scour report labkit.lab.workspace` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.37 |    $0.04 |     2.4 |
|   3 | codex  |        9 |   4 |       14 |   8 |   6 |       17.6 |    3.6 |    22.9% | $0.25 |    $0.04 |     1.8 |
|   4 | codex  |        9 |   2 |       16 |   7 |   5 |       19.7 |    3.7 |    16.4% | $0.31 |    $0.06 |     1.9 |
|   5 | codex  |        9 |   3 |       19 |   8 |   6 |       23.3 |    4.3 |    14.9% | $0.26 |    $0.06 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       19 |       23.4 |    4.4 |    15.8% |       – |
| all sources | Chao2     |         6 |       19 |        5.0 |    4.4 |    15.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                        | where                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | The Lab menu does not expose the actions of contributed header menus.                                         | packages/labkit/src/lab/labMenus.ts:53                               |     1 |     2 | medium   |
| D2  | Floating panels spill outside narrow workspaces                                                               | packages/labkit/src/lab/Workspace.less:55 (.lk-panel-tile--floating) |     2 |     4 | medium   |
| D3  | A trial ID can collide with an undocked panel’s tile ID                                                       | packages/labkit/src/lab/Workspace.tsx:113 (Workspace)                |     2 |     4 | low      |
| D4  | Moving an unkeyed child with stable tile IDs resets the child’s state                                         | packages/labkit/src/lab/Workspace.tsx:100 (Workspace)                |     2 |     1 | medium   |
| D5  | Content can start scrolling without triggering the lab fit warning                                            | packages/labkit/src/lab/fitCheck.ts:128 (useLabFitWarning)           |     2 |     4 | medium   |
| D6  | A built-in menu key collision disconnects declared rows from their values                                     | packages/labkit/src/lab/labMenus.ts:95 (merged)                      |     2 |     4 | medium   |
| D7  | An unreadable record with a long unbroken label can overflow its notice                                       | packages/labkit/src/lab/UnreadableRecords.tsx:21 (Rows)              |     2 |     1 | low      |
| D8  | A presentation can replace another lab’s saved trials                                                         | packages/labkit/src/lab/labProps.ts:147 (LabBaseProps.present)       |     2 |     1 | medium   |
| D9  | Overflow on a visible axis can be hidden from the fit diagnostic                                              | packages/labkit/src/lab/fitCheck.ts:57 (clips)                       |     2 |     2 | low      |
| D10 | Loupe warning deduplication retains custom preset IDs after unmount                                           | packages/labkit/src/lab/labChromeAll.ts:58 (warnDropped)             |     2 |     2 | low      |
| D11 | Releasing one of two identical key claims clears both.                                                        | packages/labkit/src/lab/keyClaims.ts:19 (createKeyClaims)            |     3 |     3 | low      |
| D12 | A custom loupe silently removes an unrelated chrome contribution with the same ID.                            | packages/labkit/src/lab/labChromeAll.ts:70 (withLoupe)               |     3 |     2 | low      |
| D13 | A failed ambient contribution install can leave earlier actions registered.                                   | packages/labkit/src/lab/labAmbient.ts:56 (useLabAmbient)             |     3 |     2 | low      |
| D14 | The header prop documentation incorrectly implies that a lab with neither a header nor trials drops its body. | packages/labkit/src/lab/labProps.ts:101 (LabBaseProps.header)        |     3 |     2 | low      |
| D15 | A presented lab can display an unreadable-record notice and Discard button.                                   | packages/labkit/src/lab/UnreadableRecords.tsx:18 (Rows)              |     4 |     1 | medium   |
| D16 | A long host page can trigger a fit warning for a lab that causes no page scroll.                              | packages/labkit/src/lab/fitCheck.ts:102 (explainLabScroll)           |     4 |     1 | medium   |
| D17 | A trial tile ID can collide with the workspace grid ID.                                                       | packages/labkit/src/lab/Workspace.tsx:114 (Workspace)                |     5 |     1 | low      |
| D18 | Lab menus drop conditions declared on the schema root.                                                        | packages/labkit/src/lab/labMenus.ts:105 (labMenuBar)                 |     5 |     1 | low      |
| D19 | An undo-only history lists an inactive snapshot shortcut in the shortcut sheet.                               | packages/labkit/src/lab/labChords.ts:87 (useLabChordActions)         |     5 |     1 | low      |
