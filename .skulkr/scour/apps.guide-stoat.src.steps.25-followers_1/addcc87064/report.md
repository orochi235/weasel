# apps.guide-stoat.src.steps.25-followers_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.25-followers_1` (6 files, 1005 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.39, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.39. `skulkr scour report apps.guide-stoat.src.steps.25-followers_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.22 |    $0.03 |     1.6 |
|   2 | codex  |        7 |   5 |       12 |  10 |   2 |       24.5 |   12.5 |    51.0% | $0.41 |    $0.05 |     1.7 |
|   3 | codex  |        8 |   0 |       12 |   3 |   8 |       12.4 |    0.4 |     3.7% | $0.44 |    $0.09 |     1.9 |
|   4 | codex  |        6 |   5 |       17 |   8 |   7 |       20.4 |    3.4 |    18.0% | $0.60 |    $0.10 |     2.8 |
|   5 | codex  |        6 |   1 |       18 |   4 |  12 |       18.5 |    0.5 |     4.7% | $0.60 |    $0.13 |     2.6 |
|   6 | codex  |        7 |   2 |       20 |   5 |   9 |       21.2 |    1.2 |     7.1% | $0.60 |    $0.14 |     2.9 |
|   7 | codex  |        5 |   1 |       21 |   5 |  10 |       22.1 |    1.1 |     6.5% | $0.56 |    $0.16 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       10 |       11.1 |    1.1 |     7.5% |       – |
| all sources | Chao2     |         7 |       21 |        7.0 |    1.1 |     6.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Start color slider reports a swatch that the box does not have               | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:212 (StoatEditor)          |     1 |     3 | medium   |
| D2  | Deleting Start leaves an enabled color slider that cannot edit anything          | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:209 (StoatEditor)          |     1 |     2 | low      |
| D3  | Canceling a Start color drag keeps the preview and leaves its history entry open | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)          |     1 |     3 | medium   |
| D4  | Clicking a hidden or locked box row clears the current selection                 | apps/guide-stoat/src/steps/25-followers/SelectionList.tsx:70 (SelectionList) |     1 |     1 | medium   |
| D5  | Switching canvases leaves dispatches from the previous scope in the active log   | apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx:75 (DispatchLog)     |     1 |     1 | low      |
| D6  | The dispatch log collapses to zero height in a short window                      | apps/guide-stoat/src/steps/25-followers/Stoat.css:94                         |     1 |     2 | medium   |
| D7  | Paint order moves same-layer descendants ahead of earlier painted nodes          | apps/guide-stoat/src/steps/25-followers/TreePanel.tsx:35 (layerRow)          |     1 |     1 | low      |
| D8  | Overview resize omits the main canvas's minimum box size                         | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:264 (StoatEditor)          |     2 |     2 | medium   |
| D9  | The Start color slider throws when Start is locked                               | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)          |     2 |     2 | medium   |
| D10 | Hiding a page leaves its paper and caption visible                               | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:108 (StoatEditor)          |     2 |     2 | medium   |
| D11 | The dispatch log can skip the first input after switching canvases               | apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx:79 (DispatchLog)     |     2 |     2 | low      |
| D12 | Add box remains enabled for a locked lane                                        | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:141 (StoatEditor)          |     2 |     2 | medium   |
| D13 | A straight horizontal or vertical Box drag commits a box with no area            | apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:28 (BoxInsert commit)  |     4 |     4 | medium   |
| D14 | Boxes drawn while a group is entered are inserted outside that group             | apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:37 (BoxInsert commit)  |     4 |     3 | medium   |
| D15 | The permitted sidebar width clips the overview                                   | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:164 (StoatEditor)          |     4 |     4 | medium   |
| D16 | The overview stops fitting all pages after a few Add page commands               | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:161 (StoatEditor)          |     4 |     2 | medium   |
| D17 | Start's color slider thumb stays at the old swatch throughout a drag             | apps/guide-stoat/src/steps/25-followers/StartColor.tsx:22 (StartColor)       |     4 |     4 | medium   |
| D18 | A long box label clips its page name out of the list                             | apps/guide-stoat/src/steps/25-followers/Stoat.css:164 (stoat-list-row)       |     5 |     2 | low      |
| D19 | Narrow guide frames force the canvas and sidebar into a horizontal scroller      | apps/guide-stoat/src/steps/25-followers/Stoat.css:91 (.stoat-main)           |     6 |     1 | medium   |
| D20 | Editing the last box's label can also recolor the box                            | apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:41 (BoxInsert)         |     6 |     2 | medium   |
| D21 | Next page and Fit page can target a hidden page's paper                          | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:157 (StoatEditor)          |     7 |     1 | medium   |
