# apps.guide-stoat.src.steps.36-large: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.36-large` (46 files, 3117 lines) at the frozen commit
`afb20b7ad6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report apps.guide-stoat.src.steps.36-large` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.33 |    $0.03 |     1.7 |
|   2 | codex  |        7 |   3 |       15 |  11 |   4 |       22.6 |    7.6 |    33.5% | $0.43 |    $0.05 |     1.7 |
|   3 | codex  |       14 |   7 |       22 |  14 |   5 |       35.1 |   13.1 |    31.3% | $0.51 |    $0.06 |     2.2 |
|   4 | codex  |       11 |   1 |       23 |  12 |   4 |       36.5 |   13.5 |    22.3% | $0.49 |    $0.08 |     2.0 |
|   5 | codex  |       13 |   3 |       26 |  12 |   6 |       35.6 |    9.6 |    16.8% | $0.67 |    $0.09 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       35.6 |    9.6 |    16.8% |       – |
| all sources | Chao2     |         5 |       26 |        5.0 |    9.6 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                      | where                                                                       | first | codex | severity |
|-----|-----------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Drawing a box inside an entered group puts it outside the group             | apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert)            |     1 |     3 | medium   |
| D2  | Move group and Turn group can edit a different kind of object               | apps/guide-stoat/src/steps/36-large/commands.ts:69 (canPoseGroup)           |     1 |     1 | low      |
| D3  | Opening a file can overwrite a document created while it was being read     | apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)               |     1 |     5 | medium   |
| D4  | A valid scene document can load incompatible data into Boxes                | apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)               |     1 |     3 | medium   |
| D5  | The overview cannot fit the generated large document                        | apps/guide-stoat/src/steps/36-large/Stoat.tsx:233 (StoatEditor)             |     1 |     1 | medium   |
| D6  | Add box enables for a locked lane and throws when used                      | apps/guide-stoat/src/steps/36-large/edits.ts:32 (canAddBox)                 |     1 |     4 | medium   |
| D7  | The Start color slider attempts writes to a locked box                      | apps/guide-stoat/src/steps/36-large/toolbars.tsx:95 (HistoryBar)            |     1 |     4 | medium   |
| D8  | The Start color slider stays enabled when the document has no Start box     | apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)            |     1 |     5 | medium   |
| D9  | Recolor silently fails when one box is locked                               | apps/guide-stoat/src/steps/36-large/edits.ts:59 (recolor)                   |     1 |     4 | medium   |
| D10 | A modified click on a connection handle has no binding                      | apps/guide-stoat/src/steps/36-large/connect.ts:120 (connectContribution)    |     1 |     5 | low      |
| D11 | Sidebar resizing can push its controls outside the workspace                | apps/guide-stoat/src/steps/36-large/Stoat.css:72 (.stoat-side)              |     1 |     2 | medium   |
| D12 | Last step can show an edit from the previous document                       | apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx:15 (HistoryPanel)      |     1 |     2 | low      |
| D13 | Hiding the rulers also removes existing guides and their snapping           | apps/guide-stoat/src/steps/36-large/Stoat.tsx:209 (StoatEditor)             |     2 |     1 | medium   |
| D14 | A link reverses direction when its boxes partially overlap                  | apps/guide-stoat/src/steps/36-large/link.ts:31 (endsOf)                     |     2 |     2 | medium   |
| D15 | A zero-width outline becomes the box's fill at low zoom                     | apps/guide-stoat/src/steps/36-large/drawBox.ts:114 (BOX_PAINTER block rung) |     2 |     2 | low      |
| D16 | Drawn and duplicated boxes change the numbering of boxes added to the lane  | apps/guide-stoat/src/steps/36-large/edits.ts:22 (addedBoxesOf)              |     3 |     1 | low      |
| D17 | Resizing a box leaves its label centered in its old bounds                  | apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:50 (BoxInsert)            |     3 |     2 | medium   |
| D18 | A non-box on top of a target box blocks a connection to it                  | apps/guide-stoat/src/steps/36-large/connect.ts:62 (boxAt)                   |     3 |     1 | medium   |
| D19 | Hidden boxes still offer connection snap centers                            | apps/guide-stoat/src/steps/36-large/centers.ts:17 (BOX_CENTERS.collect)     |     3 |     1 | medium   |
| D20 | The 100% command moves the viewport back to the document origin             | apps/guide-stoat/src/steps/36-large/commands.ts:65 (useCommands)            |     3 |     1 | medium   |
| D21 | Ending one stencil carry clears another carry's ghost                       | apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:84 (StencilPalette)  |     3 |     2 | low      |
| D22 | A hidden lane remains an active destination for Add box                     | apps/guide-stoat/src/steps/36-large/edits.ts:27 (laneOf)                    |     3 |     1 | low      |
| D23 | Canceling a stencil drag can still insert a stencil                         | apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:101 (StencilPalette) |     4 |     1 | medium   |
| D24 | The Start color slider reports blue when the Start box's fill is a gradient | apps/guide-stoat/src/steps/36-large/toolbars.tsx:102 (HistoryBar)           |     5 |     1 | low      |
| D25 | Resizing a box from the overview bypasses Stoat's minimum dimensions        | apps/guide-stoat/src/steps/36-large/Stoat.tsx:318 (StoatEditor)             |     5 |     1 | medium   |
| D26 | The Boxes list treats locked and hidden rows as selection targets           | apps/guide-stoat/src/steps/36-large/SelectionList.tsx:76 (SelectionList)    |     5 |     1 | medium   |
