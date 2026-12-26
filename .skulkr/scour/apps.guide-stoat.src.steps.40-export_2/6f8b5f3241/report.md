# apps.guide-stoat.src.steps.40-export_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.40-export_2` (6 files, 1198 lines) at the frozen commit
`6f8b5f3241`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.91, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.91. `skulkr scour report apps.guide-stoat.src.steps.40-export_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.18 |    $0.03 |     1.0 |
|   2 | codex  |       10 |   5 |       12 |   7 |   5 |       14.4 |    2.5 |    17.0% | $0.55 |    $0.06 |     2.7 |
|   3 | codex  |        7 |   2 |       14 |   7 |   4 |       18.1 |    4.1 |    18.6% | $0.46 |    $0.08 |     2.1 |
|   4 | codex  |        7 |   1 |       15 |   6 |   3 |       19.5 |    4.5 |    14.1% | $0.38 |    $0.10 |     1.5 |
|   5 | codex  |        9 |   3 |       18 |   9 |   1 |       32.4 |   14.4 |    20.3% | $0.56 |    $0.12 |     2.7 |
|   6 | codex  |       12 |  12 |       30 |  21 |   1 |      117.5 |   87.5 |    38.2% | $0.62 |    $0.09 |     3.6 |
|   7 | codex  |       12 |   1 |       31 |  12 |  11 |       36.6 |    5.6 |    14.1% | $0.68 |    $0.11 |     3.5 |
|   8 | codex  |        9 |   0 |       31 |  10 |   6 |       38.3 |    7.3 |    11.5% | $0.68 |    $0.13 |     3.6 |
|   9 | codex  |       11 |   0 |       31 |  10 |   2 |       53.2 |   22.2 |    11.2% | $0.64 |    $0.15 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       14 |       16.3 |    2.3 |     5.2% |       – |
| all sources | Chao2     |         9 |       31 |        9.0 |   22.2 |    11.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Resizing from the overview bypasses Stoat’s box size floor                                          | apps/guide-stoat/src/steps/40-export/Stoat.tsx:313 (StoatEditor)          |     1 |     3 | medium   |
| D2  | Paste status attributes every omission to the first reason                                          | apps/guide-stoat/src/steps/40-export/clipboard.ts:18 (omissionNote)       |     1 |     1 | low      |
| D3  | Connect snaps to a box that was hidden in the paint-order panel                                     | apps/guide-stoat/src/steps/40-export/centers.ts:16 (BOX_CENTERS.collect)  |     1 |     4 | medium   |
| D4  | Clicking a connection handle with Shift or Ctrl leaves a claimed press unhandled                    | apps/guide-stoat/src/steps/40-export/connect.ts:120 (connectContribution) |     1 |     4 | low      |
| D5  | Recolor changes fills on locked boxes                                                               | apps/guide-stoat/src/steps/40-export/edits.ts:59 (recolor)                |     1 |     5 | medium   |
| D6  | Add box accepts a locked lane                                                                       | apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)              |     1 |     5 | medium   |
| D7  | The 100% command jumps away from the page being inspected                                           | apps/guide-stoat/src/steps/40-export/commands.ts:81 (useCommands)         |     1 |     1 | medium   |
| D8  | A non-box hit blocks a connection to a box beneath it                                               | apps/guide-stoat/src/steps/40-export/connect.ts:62 (boxAt)                |     2 |     2 | low      |
| D9  | The Start color slider attempts to update a locked box                                              | apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)            |     2 |     4 | medium   |
| D10 | Opening labels keep their original layout box after a resize                                        | apps/guide-stoat/src/steps/40-export/document.ts:50 (label)               |     2 |     2 | medium   |
| D11 | Style offers edits that a locked selection will refuse                                              | apps/guide-stoat/src/steps/40-export/StylePanel.tsx:31 (PaintRow)         |     2 |     1 | low      |
| D12 | A successful paste leaves the previous paste warning visible                                        | apps/guide-stoat/src/steps/40-export/clipboard.ts:38 (useStoatClipboard)  |     2 |     3 | low      |
| D13 | Connect snaps to boxes hidden inside a collapsed group                                              | apps/guide-stoat/src/steps/40-export/centers.ts:13 (BOX_CENTERS.collect)  |     3 |     3 | medium   |
| D14 | Hiding a page in Paint order leaves its paper visible                                               | apps/guide-stoat/src/steps/40-export/TreePanel.tsx:66 (TreePanel)         |     3 |     1 | low      |
| D15 | Deleting an earlier added box makes the next added box reuse a label that a surviving box still has | apps/guide-stoat/src/steps/40-export/edits.ts:43 (addBox)                 |     4 |     1 | low      |
| D16 | The overview crops the built-in large document                                                      | apps/guide-stoat/src/steps/40-export/Stoat.tsx:226 (StoatEditor)          |     5 |     1 | medium   |
| D17 | Add box creates content inside a hidden lane                                                        | apps/guide-stoat/src/steps/40-export/edits.ts:27 (laneOf)                 |     5 |     1 | medium   |
| D18 | Canceling the Start color slider can replace the original gradient                                  | apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)            |     5 |     1 | medium   |
| D19 | Zoom buttons can reverse the direction of zoom                                                      | apps/guide-stoat/src/steps/40-export/commands.ts:77 (zoomBy)              |     6 |     4 | medium   |
| D20 | Connect can snap to one box and then link a different box                                           | apps/guide-stoat/src/steps/40-export/connect.ts:76 (connectAction)        |     6 |     4 | medium   |
| D21 | Connect can drop through its own source box onto a box beneath it                                   | apps/guide-stoat/src/steps/40-export/connect.ts:64 (boxAt)                |     6 |     3 | medium   |
| D22 | Changing a box's color with the slider resets its fill opacity                                      | apps/guide-stoat/src/steps/40-export/edits.ts:107 (boxWithColor)          |     6 |     4 | medium   |
| D23 | New and Open can leave a different document's objects selected                                      | apps/guide-stoat/src/steps/40-export/Stoat.tsx:234 (StoatEditor)          |     6 |     3 | medium   |
| D24 | Toolbar zoom can move the camera past its pan limits                                                | apps/guide-stoat/src/steps/40-export/commands.ts:76 (zoomBy)              |     6 |     3 | medium   |
| D25 | Fit page and PDF export stay enabled in a document without pages                                    | apps/guide-stoat/src/steps/40-export/commands.ts:73 (useCommands)         |     6 |     4 | low      |
| D26 | A ruler guide can make a connection release inside a box create no link                             | apps/guide-stoat/src/steps/40-export/connect.ts:92 (connectAction)        |     6 |     4 | medium   |
| D27 | A connection drag can commit after the source box has been replaced                                 | apps/guide-stoat/src/steps/40-export/connect.ts:89 (connectAction)        |     6 |     4 | medium   |
| D28 | Add box edits a lane on another page                                                                | apps/guide-stoat/src/steps/40-export/edits.ts:36 (laneOf)                 |     6 |     1 | medium   |
| D29 | The editor's fixed canvas pushes the sidebar off narrow displays                                    | apps/guide-stoat/src/steps/40-export/Stoat.tsx:275 (StoatEditor)          |     6 |     4 | medium   |
| D30 | Add Page uses the editor's generic paper size for a pageless Stoat document                         | apps/guide-stoat/src/steps/40-export/Stoat.tsx:157 (StoatEditor)          |     6 |     3 | low      |
| D31 | SVG and PNG export can export a page that is hidden                                                 | apps/guide-stoat/src/steps/40-export/commands.ts:66 (useCommands)         |     7 |     1 | medium   |
