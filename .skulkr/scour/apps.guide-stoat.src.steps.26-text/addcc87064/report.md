# apps.guide-stoat.src.steps.26-text: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.26-text` (18 files, 2053 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report apps.guide-stoat.src.steps.26-text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.21 |    $0.02 |     1.3 |
|   2 | codex     |       11 |   6 |       15 |  10 |   5 |       20.0 |    5.0 |    25.0% | $0.43 |    $0.04 |     1.6 |
|   3 | codex     |        9 |   3 |       18 |  11 |   3 |       31.4 |   13.4 |    29.8% | $0.40 |    $0.06 |     1.7 |
|   4 | codex     |        9 |   2 |       20 |  11 |   4 |       31.3 |   11.3 |    23.3% | $0.43 |    $0.07 |     2.0 |
|   5 | codex     |       10 |   3 |       23 |  12 |   5 |       34.5 |   11.5 |    20.7% | $0.39 |    $0.08 |     1.4 |
|   6 | carryover |        2 |   2 |       25 |  14 |   5 |       41.3 |   16.3 |    24.5% | $0.17 |    $0.08 |     0.2 |
|   7 | codex     |        6 |   5 |       30 |  19 |   4 |       68.7 |   38.7 |    31.7% | $0.77 |    $0.09 |     4.1 |
|   8 | codex     |        6 |   2 |       32 |  18 |   7 |       52.3 |   20.3 |    26.1% | $0.55 |    $0.11 |     2.9 |
|   9 | codex     |        5 |   3 |       35 |  20 |   8 |       57.2 |   22.2 |    27.1% | $0.75 |    $0.12 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        2 |          – |      – |        – |       – |
| codex             | Chao2     |         3 |       11 |       14.0 |    3.0 |    21.2% |       – |
| all sources       | Chao2     |         9 |       35 |        9.0 |   66.0 |    65.3% |       – |
| codex × carryover | Chapman   |         – |       35 |      101.0 |   66.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                                        | first | codex | carryover | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Add box remains enabled when the lane is locked                                                                                   | apps/guide-stoat/src/steps/26-text/edits.ts:32 (canAddBox)                   |     1 |     5 |         0 | medium   |
| D2  | Start's color slider throws when Start is locked                                                                                  | apps/guide-stoat/src/steps/26-text/edits.ts:79 (setBoxColor)                 |     1 |     5 |         0 | medium   |
| D3  | Start's color slider announces blue for fills outside its palette                                                                 | apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)               |     1 |     5 |         0 | low      |
| D4  | The 100% command jumps away from the current page                                                                                 | apps/guide-stoat/src/steps/26-text/commands.ts:76 (commandsOf)               |     1 |     2 |         0 | medium   |
| D5  | Connection handles claim modified clicks without handling them                                                                    | apps/guide-stoat/src/steps/26-text/connect.ts:116 (connectContribution)      |     1 |     3 |         0 | low      |
| D6  | Add page can throw when the page run is locked                                                                                    | apps/guide-stoat/src/steps/26-text/commands.ts:89 (commandsOf)               |     1 |     1 |         0 | medium   |
| D7  | Locking one box prevents Recolor from recoloring any box                                                                          | apps/guide-stoat/src/steps/26-text/edits.ts:61 (recolor)                     |     1 |     5 |         0 | medium   |
| D8  | A connector arrow points backward when its boxes partly overlap                                                                   | apps/guide-stoat/src/steps/26-text/link.ts:30 (endsOf)                       |     1 |     2 |         0 | low      |
| D9  | Drawn boxes affect the labels and colors assigned by Add box                                                                      | apps/guide-stoat/src/steps/26-text/edits.ts:43 (addBox)                      |     1 |     1 |         0 | low      |
| D10 | Hiding a page leaves its paper and caption visible                                                                                | apps/guide-stoat/src/steps/26-text/Stoat.tsx:108 (StoatEditor)               |     2 |     1 |         0 | medium   |
| D11 | Open can accept incompatible box data and crash on render                                                                         | apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)                 |     2 |     2 |         0 | medium   |
| D12 | Connection snapping offers hidden boxes                                                                                           | apps/guide-stoat/src/steps/26-text/centers.ts:17 (collect)                   |     2 |     2 |         0 | medium   |
| D13 | Box labels retain their original layout when the box is resized                                                                   | apps/guide-stoat/src/steps/26-text/document.ts:44 (label)                    |     2 |     5 |         0 | medium   |
| D14 | Overview resizing omits Stoat's minimum box size                                                                                  | apps/guide-stoat/src/steps/26-text/Stoat.tsx:275 (StoatEditor)               |     2 |     3 |         0 | medium   |
| D15 | Canceling a color drag can replace a gradient fill with blue                                                                      | apps/guide-stoat/src/steps/26-text/Stoat.tsx:214 (StoatEditor)               |     2 |     1 |         0 | medium   |
| D16 | The page name disappears beside a long box label                                                                                  | apps/guide-stoat/src/steps/26-text/Stoat.css:160 (stoat-list-row)            |     3 |     1 |         0 | low      |
| D17 | Opening an earlier Stoat file silently loses editable labels                                                                      | apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)                 |     3 |     1 |         0 | medium   |
| D18 | Deleting an earlier box makes the next added box reuse a visible name                                                             | apps/guide-stoat/src/steps/26-text/edits.ts:43 (addBox)                      |     3 |     1 |         0 | low      |
| D19 | A slower earlier Open can overwrite the document loaded by a later Open                                                           | apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)                 |     4 |     1 |         0 | medium   |
| D20 | A narrow editor pushes the sidebar and its resize handle beyond the viewport                                                      | apps/guide-stoat/src/steps/26-text/Stoat.css:49 (.stoat-body)                |     4 |     1 |         0 | low      |
| D21 | Start's color slider stays active after Start is deleted                                                                          | apps/guide-stoat/src/steps/26-text/Stoat.tsx:210 (StoatEditor)               |     5 |     1 |         0 | low      |
| D22 | A connect drag can snap to a different box and miss the visible drop target                                                       | apps/guide-stoat/src/steps/26-text/connect.ts:83 (connectAction)             |     5 |     1 |         0 | low      |
| D23 | The history panel carries the previous document's last step into a newly opened file                                              | apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx:14 (HistoryPanel)        |     5 |     1 |         0 | low      |
| D24 | The connection handle claims modified clicks and drags that its bindings do not match, so the press is dropped with a dev warning | apps/guide-stoat/src/steps/26-text/connect.ts:116 (connectContribution)      |     6 |     0 |         1 | low      |
| D25 | A connection dropped on a touching or overlapping box writes a link that is never drawn and cannot be picked                      | apps/guide-stoat/src/steps/26-text/connect.ts:84 (connectAction onEnd)       |     6 |     0 |         1 | medium   |
| D26 | Drawing a box while inside a group inserts it outside that group                                                                  | apps/guide-stoat/src/steps/26-text/BoxInsert.tsx:38 (BoxInsert)              |     7 |     2 |         0 | medium   |
| D27 | Open can restore pre-text labels through Undo without upgrading them                                                              | apps/guide-stoat/src/steps/26-text/file.ts:45 (openFromFile)                 |     7 |     2 |         0 | medium   |
| D28 | Add box puts new boxes in a hidden lane                                                                                           | apps/guide-stoat/src/steps/26-text/edits.ts:39 (canAddBox)                   |     7 |     2 |         0 | medium   |
| D29 | Long labels paint beyond the edges of their boxes                                                                                 | apps/guide-stoat/src/steps/26-text/label.ts:21 (labelData)                   |     7 |     2 |         0 | medium   |
| D30 | The palette slider reports a translucent fill as its opaque swatch                                                                | apps/guide-stoat/src/steps/26-text/edits.ts:94 (colorIndexOf)                |     7 |     1 |         0 | low      |
| D31 | Box names in the list wrap instead of truncating with an ellipsis                                                                 | apps/guide-stoat/src/steps/26-text/Stoat.css:197 (.stoat-list-name)          |     8 |     1 |         0 | low      |
| D32 | Changing Start's palette color resets its fill opacity                                                                            | apps/guide-stoat/src/steps/26-text/edits.ts:105 (boxWithColor)               |     8 |     1 |         0 | low      |
| D33 | The color slider announces the previous swatch during a drag                                                                      | apps/guide-stoat/src/steps/26-text/BoxColorSlider.tsx:31 (BoxColorSlider)    |     9 |     1 |         0 | low      |
| D34 | Clearing a box label leaves its list row without a box name                                                                       | apps/guide-stoat/src/steps/26-text/SelectionList.tsx:29 (nameOf)             |     9 |     1 |         0 | low      |
| D35 | The box insert type advertises fill and stroke overrides that it drops                                                            | apps/guide-stoat/src/steps/26-text/BoxInsert.tsx:15 (InsertExtrasByKind.box) |     9 |     1 |         0 | low      |
