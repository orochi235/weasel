# apps.guide-stoat.src.steps.27-clipboard_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.27-clipboard_2` (14 files, 1202 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.35. `skulkr scour report apps.guide-stoat.src.steps.27-clipboard_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.22 |    $0.04 |     1.3 |
|   2 | codex     |        6 |   2 |        8 |   4 |   4 |        9.0 |    1.0 |    11.1% | $0.37 |    $0.07 |     1.5 |
|   3 | codex     |        9 |   3 |       11 |   4 |   4 |       12.3 |    1.3 |     9.5% | $0.46 |    $0.10 |     2.0 |
|   4 | codex     |        6 |   0 |       11 |   2 |   5 |       11.3 |    0.3 |     2.8% | $0.35 |    $0.13 |     1.4 |
|   5 | carryover |        2 |   2 |       13 |   4 |   5 |       14.3 |    1.3 |     8.5% | $0.17 |    $0.12 |     0.2 |
|   6 | codex     |        3 |   3 |       16 |   7 |   5 |       20.1 |    4.1 |    17.0% | $0.47 |    $0.13 |     2.5 |
|   7 | codex     |        6 |   4 |       20 |   9 |   7 |       25.0 |    5.0 |    18.8% | $0.66 |    $0.14 |     3.2 |
|   8 | codex     |        3 |   2 |       22 |  10 |   8 |       27.5 |    5.5 |    19.9% | $0.58 |    $0.15 |     2.7 |
|   9 | codex     |        5 |   2 |       24 |  10 |   9 |       28.9 |    4.9 |    17.7% | $0.57 |    $0.16 |     3.1 |
|  10 | codex     |        8 |   2 |       26 |   9 |  10 |       29.6 |    3.6 |    13.4% | $0.72 |    $0.18 |     3.6 |
|  11 | codex     |        5 |   1 |       27 |  10 |   9 |       32.1 |    5.1 |    14.4% | $0.51 |    $0.19 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        2 |          – |      – |        – |       – |
| codex             | Chao2     |         6 |       16 |       22.7 |    6.7 |    22.2% |       – |
| all sources       | Chao2     |        11 |       27 |       11.0 |   12.5 |    31.6% |       – |
| codex × carryover | Chapman   |         – |       27 |       39.5 |   12.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                                          | first | codex | carryover | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Recolor attempts to write locked boxes                                                                                                                                                              | apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)                  |     1 |     4 |         0 | medium   |
| D2  | Add box remains enabled for a locked lane                                                                                                                                                           | apps/guide-stoat/src/steps/27-clipboard/edits.ts:35 (canAddBox)                |     1 |     4 |         0 | medium   |
| D3  | The 100% command jumps back to the document origin                                                                                                                                                  | apps/guide-stoat/src/steps/27-clipboard/commands.ts:76 (commandsOf)            |     1 |     2 |         0 | medium   |
| D4  | Overlapping boxes reverse the link's arrow                                                                                                                                                          | apps/guide-stoat/src/steps/27-clipboard/link.ts:34 (endsOf)                    |     1 |     4 |         0 | medium   |
| D5  | Removing a lane box can duplicate the next box's label                                                                                                                                              | apps/guide-stoat/src/steps/27-clipboard/edits.ts:43 (addBox)                   |     1 |     2 |         0 | low      |
| D6  | Modified clicks on connection handles are claimed without a handler                                                                                                                                 | apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 (connectContribution)   |     1 |     2 |         0 | low      |
| D7  | The Start color slider attempts to update a locked box                                                                                                                                              | apps/guide-stoat/src/steps/27-clipboard/edits.ts:81 (setBoxColor)              |     2 |     2 |         0 | medium   |
| D8  | Resizing an opening box leaves its label centered in the original rectangle                                                                                                                         | apps/guide-stoat/src/steps/27-clipboard/document.ts:42 (label)                 |     2 |     5 |         0 | medium   |
| D9  | Duplicate can put a fifth box in the lane                                                                                                                                                           | apps/guide-stoat/src/steps/27-clipboard/lane.ts:8 (LANE_LAYOUT)                |     3 |     1 |         0 | medium   |
| D10 | Start's color slider reports blue for a gradient                                                                                                                                                    | apps/guide-stoat/src/steps/27-clipboard/edits.ts:72 (colorIndexOf)             |     3 |     1 |         0 | low      |
| D11 | An earlier Open can overwrite a later Open                                                                                                                                                          | apps/guide-stoat/src/steps/27-clipboard/file.ts:30 (openFromFile)              |     3 |     2 |         0 | medium   |
| D12 | Recolor attempts to edit locked boxes                                                                                                                                                               | apps/guide-stoat/src/steps/30-kit/commands.ts:93 (commandsOf)                  |     – |     0 |         0 | medium   |
| D13 | Setting zoom to 100% jumps away from the current page                                                                                                                                               | apps/guide-stoat/src/steps/30-kit/commands.ts:76 (commandsOf)                  |     – |     0 |         0 | medium   |
| D14 | A modified click (or a drag with a modifier outside the snap roles) on the connection handle is claimed by the handle's surface but matches no binding, so it is dropped with a development warning | apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 (click binding)         |     5 |     0 |         1 | low      |
| D15 | A connection dropped on a touching or overlapping box writes a link that is never drawn and cannot be picked or selected                                                                            | apps/guide-stoat/src/steps/27-clipboard/connect.ts:84 (connect action's onEnd) |     5 |     1 |         1 | medium   |
| D16 | Fit page and Next page can navigate to hidden pages                                                                                                                                                 | apps/guide-stoat/src/steps/27-clipboard/commands.ts:44 (commandsOf)            |     6 |     3 |         0 | medium   |
| D17 | Add box inserts into a hidden lane                                                                                                                                                                  | apps/guide-stoat/src/steps/27-clipboard/edits.ts:39 (canAddBox)                |     6 |     4 |         0 | medium   |
| D18 | A partially successful clipboard paste reports its omissions twice                                                                                                                                  | apps/guide-stoat/src/steps/27-clipboard/clipboard.ts:45 (useStoatClipboard)    |     6 |     2 |         0 | low      |
| D19 | Opening a document carries the previous document's entered group into it                                                                                                                            | apps/guide-stoat/src/steps/27-clipboard/file.ts:39 (openFromFile)              |     7 |     1 |         0 | medium   |
| D20 | A connection can snap to a box the release cannot pick                                                                                                                                              | apps/guide-stoat/src/steps/27-clipboard/connect.ts:73 (connectAction)          |     7 |     2 |         0 | medium   |
| D21 | StoatData excludes standalone text that the enabled preset inserts                                                                                                                                  | apps/guide-stoat/src/steps/27-clipboard/model.ts:51 (StoatData)                |     7 |     1 |         0 | low      |
| D22 | A stencil advertises a drop preview on the locked boxes layer                                                                                                                                       | apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts:33 (dropStencilAction)  |     7 |     4 |         0 | low      |
| D23 | Alternating the Paste button and Cmd+V stacks pasted copies on top of each other                                                                                                                    | apps/guide-stoat/src/steps/27-clipboard/clipboard.ts:41 (useStoatClipboard)    |     8 |     1 |         0 | medium   |
| D24 | A box whose fill is removed still intercepts clicks throughout its empty interior                                                                                                                   | apps/guide-stoat/src/steps/27-clipboard/drawBox.ts:21 (BOX_PAINTER)            |     8 |     1 |         0 | medium   |
| D25 | A pending connection can write into the document opened during the drag                                                                                                                             | apps/guide-stoat/src/steps/27-clipboard/connect.ts:88 (connectAction)          |     9 |     3 |         0 | medium   |
| D26 | Rounded box painters leave unpainted corners pickable                                                                                                                                               | apps/guide-stoat/src/steps/27-clipboard/drawBox.ts:21 (BOX_PAINTER)            |     9 |     2 |         0 | low      |
| D27 | Connector endpoints miss the painted outline after a nonuniform resize                                                                                                                              | apps/guide-stoat/src/steps/27-clipboard/link.ts:31 (edgeToward)                |    10 |     1 |         0 | medium   |
| D28 | Start's color slider resets the fill's opacity                                                                                                                                                      | apps/guide-stoat/src/steps/27-clipboard/edits.ts:105 (boxWithColor)            |    10 |     1 |         0 | low      |
| D29 | Open accepts box data that crashes the editor                                                                                                                                                       | apps/guide-stoat/src/steps/27-clipboard/file.ts:38 (openFromFile)              |    11 |     1 |         0 | medium   |
