# apps.guide-stoat.src.steps.40-export_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.40-export_2` (12 files, 1198 lines) at the frozen commit
`6f8b5f3241`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr scour report apps.guide-stoat.src.steps.40-export_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       32.4 |   14.4 |    20.3% |       – |
| all sources | Chao2     |         5 |       18 |        5.0 |   14.4 |    20.3% |       – |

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
| D10 | Opening labels keep their original layout box after a resize                                        | apps/guide-stoat/src/steps/40-export/document.ts:50 (label)               |     2 |     1 | medium   |
| D11 | Style offers edits that a locked selection will refuse                                              | apps/guide-stoat/src/steps/40-export/StylePanel.tsx:31 (PaintRow)         |     2 |     1 | low      |
| D12 | A successful paste leaves the previous paste warning visible                                        | apps/guide-stoat/src/steps/40-export/clipboard.ts:38 (useStoatClipboard)  |     2 |     3 | low      |
| D13 | Connect snaps to boxes hidden inside a collapsed group                                              | apps/guide-stoat/src/steps/40-export/centers.ts:13 (BOX_CENTERS.collect)  |     3 |     3 | medium   |
| D14 | Hiding a page in Paint order leaves its paper visible                                               | apps/guide-stoat/src/steps/40-export/TreePanel.tsx:66 (TreePanel)         |     3 |     1 | low      |
| D15 | Deleting an earlier added box makes the next added box reuse a label that a surviving box still has | apps/guide-stoat/src/steps/40-export/edits.ts:43 (addBox)                 |     4 |     1 | low      |
| D16 | The overview crops the built-in large document                                                      | apps/guide-stoat/src/steps/40-export/Stoat.tsx:226 (StoatEditor)          |     5 |     1 | medium   |
| D17 | Add box creates content inside a hidden lane                                                        | apps/guide-stoat/src/steps/40-export/edits.ts:27 (laneOf)                 |     5 |     1 | medium   |
| D18 | Canceling the Start color slider can replace the original gradient                                  | apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)            |     5 |     1 | medium   |
