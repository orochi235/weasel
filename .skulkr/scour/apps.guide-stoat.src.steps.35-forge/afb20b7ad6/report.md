# apps.guide-stoat.src.steps.35-forge: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.35-forge` (46 files, 2937 lines) at the frozen commit
`afb20b7ad6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report apps.guide-stoat.src.steps.35-forge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.35 |    $0.03 |     2.0 |
|   2 | codex  |       10 |   3 |       14 |   7 |   7 |       15.8 |    1.8 |    11.1% | $0.60 |    $0.07 |     2.4 |
|   3 | codex  |       14 |   5 |       19 |   9 |   4 |       25.8 |    6.8 |    17.8% | $0.66 |    $0.08 |     3.0 |
|   4 | codex  |        7 |   4 |       23 |  12 |   5 |       33.8 |   10.8 |    22.4% | $0.48 |    $0.09 |     1.7 |
|   5 | codex  |       15 |   5 |       28 |  14 |   5 |       43.7 |   15.7 |    20.8% | $0.62 |    $0.10 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       28 |       43.7 |   15.7 |    20.8% |       – |
| all sources | Chao2     |         5 |       28 |        5.0 |   15.7 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Start color slider shows blue for fills outside its palette                                   | apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)              |     1 |     4 | low      |
| D2  | The overview allows resizes below Stoat's minimum size                                            | apps/guide-stoat/src/steps/35-forge/Stoat.tsx:285 (StoatEditor)               |     1 |     1 | medium   |
| D3  | Add box is enabled for a locked lane                                                              | apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)                   |     1 |     5 | medium   |
| D4  | Recolor attempts to write locked boxes                                                            | apps/guide-stoat/src/steps/35-forge/edits.ts:59 (recolor)                     |     1 |     3 | medium   |
| D5  | Start's color slider tries to edit a locked Start                                                 | apps/guide-stoat/src/steps/35-forge/toolbars.tsx:95 (HistoryBar)              |     1 |     4 | medium   |
| D6  | Canceling the color slider leaves its document edit in history                                    | apps/guide-stoat/src/steps/35-forge/toolbars.tsx:99 (HistoryBar)              |     1 |     2 | medium   |
| D7  | Links reverse direction between partially overlapping boxes                                       | apps/guide-stoat/src/steps/35-forge/link.ts:29 (endsOf)                       |     1 |     1 | medium   |
| D8  | A pending Open can replace a document created by a later New                                      | apps/guide-stoat/src/steps/35-forge/commands.ts:41 (useCommands)              |     1 |     4 | medium   |
| D9  | The 100% command jumps away from the current page                                                 | apps/guide-stoat/src/steps/35-forge/commands.ts:56 (useCommands)              |     1 |     3 | medium   |
| D10 | The box tool previews insertion into an entered group but commits to the page                     | apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:31 (BoxInsert)              |     1 |     4 | medium   |
| D11 | Canceling a stencil carry can still activate the stencil row                                      | apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:101 (StencilPalette)   |     1 |     3 | medium   |
| D12 | Other insertion tools advance the Add box sequence                                                | apps/guide-stoat/src/steps/35-forge/edits.ts:22 (addedBoxesOf)                |     2 |     3 | low      |
| D13 | The last history step survives a document replacement                                             | apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx:15 (HistoryPanel)        |     2 |     2 | low      |
| D14 | Unlocking the backdrop can put dropped images on the backdrop layer                               | apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:24 (BoxInsert)              |     2 |     1 | low      |
| D15 | The canvas and sidebar overflow narrow workspaces                                                 | apps/guide-stoat/src/steps/35-forge/Stoat.css:65 (.stoat-body)                |     3 |     1 | medium   |
| D16 | New retains the selection from the previous document                                              | apps/guide-stoat/src/steps/35-forge/document.ts:116 (loadFirstDocument)       |     3 |     1 | low      |
| D17 | Connection drags can snap to a hidden box                                                         | apps/guide-stoat/src/steps/35-forge/centers.ts:17 (BOX_CENTERS.collect)       |     3 |     2 | medium   |
| D18 | A modified click on a connection handle has no matching action                                    | apps/guide-stoat/src/steps/35-forge/connect.ts:120 (connectContribution)      |     3 |     1 | low      |
| D19 | Saving during a paint preview can save a change with no undo entry                                | apps/guide-stoat/src/steps/35-forge/file.ts:18 (saveToFile)                   |     3 |     1 | medium   |
| D20 | Connecting an overlapping pair of boxes can create a link with no visible line or selectable path | apps/guide-stoat/src/steps/35-forge/connect.ts:88 (connectAction)             |     4 |     2 | medium   |
| D21 | The Start color slider remains editable after Start is deleted                                    | apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)              |     4 |     2 | low      |
| D22 | Toggling rulers off also turns off existing guide targets                                         | apps/guide-stoat/src/steps/35-forge/Stoat.tsx:180 (StoatEditor)               |     4 |     1 | medium   |
| D23 | Resizing a box leaves its label laid out at the original size                                     | apps/guide-stoat/src/steps/35-forge/document.ts:47 (label)                    |     4 |     1 | medium   |
| D24 | File Open accepts another application's scene as a Stoat document                                 | apps/guide-stoat/src/steps/35-forge/file.ts:35 (openFromFile)                 |     5 |     1 | medium   |
| D25 | Connection drops can pick a non-box in place of a visible box                                     | apps/guide-stoat/src/steps/35-forge/connect.ts:62 (boxAt)                     |     5 |     1 | medium   |
| D26 | Two simultaneous stencil carries overwrite and clear one another's ghost                          | apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:87 (press)             |     5 |     1 | low      |
| D27 | The standalone inspector story exposes paint controls with no actions to run                      | apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:43 (InspectorStory) |     5 |     1 | low      |
| D28 | Deleting a lane box can make the next addition reuse a surviving box's label                      | apps/guide-stoat/src/steps/35-forge/edits.ts:43 (addBox)                      |     5 |     1 | low      |
