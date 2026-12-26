# apps.guide-stoat.src.steps.27-clipboard_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.27-clipboard_1` (7 files, 1180 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report apps.guide-stoat.src.steps.27-clipboard_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.32 |    $0.04 |     2.0 |
|   2 | codex     |        8 |   3 |       11 |   6 |   5 |       12.8 |    1.8 |    14.1% | $0.36 |    $0.06 |     1.7 |
|   3 | codex     |        8 |   3 |       14 |   7 |   4 |       18.1 |    4.1 |    18.6% | $0.45 |    $0.08 |     2.0 |
|   4 | codex     |        7 |   2 |       16 |   8 |   3 |       24.0 |    8.0 |    20.6% | $0.45 |    $0.10 |     1.9 |
|   5 | codex     |        5 |   1 |       17 |   9 |   2 |       33.2 |   16.2 |    22.5% | $0.35 |    $0.11 |     1.2 |
|   6 | carryover |        0 |   0 |       17 |   9 |   2 |       33.9 |   16.9 |    23.0% | $0.00 |    $0.11 |     0.0 |
|   7 | codex     |        5 |   5 |       22 |  14 |   2 |       64.0 |   42.0 |    32.6% | $0.59 |    $0.11 |     3.6 |
|   8 | codex     |        6 |   4 |       26 |  16 |   4 |       54.0 |   28.0 |    31.8% | $0.51 |    $0.12 |     2.3 |
|   9 | codex     |        4 |   2 |       28 |  17 |   4 |       60.1 |   32.1 |    31.5% | $0.46 |    $0.13 |     2.3 |
|  10 | codex     |        8 |   4 |       32 |  19 |   5 |       64.5 |   32.5 |    30.4% | $0.58 |    $0.13 |     2.8 |
|  11 | codex     |        7 |   2 |       34 |  19 |   6 |       61.3 |   27.3 |    27.1% | $0.63 |    $0.14 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| codex             | Chao2     |         5 |       17 |       27.0 |   10.0 |    27.8% |       – |
| all sources       | Chao2     |        11 |       34 |       11.0 |   27.3 |    27.1% |       – |
| codex × carryover | Chapman   |         – |       34 |       34.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                                          | first | codex | carryover | severity |
|-----|------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Start's color slider reports blue for gradients and missing boxes                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)            |     1 |     3 |         0 | medium   |
| D2  | Hiding a page in Paint order leaves its paper and caption visible                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:110 (StoatEditor)            |     1 |     5 |         0 | medium   |
| D3  | Clicking a locked or hidden box row clears the current selection                                     | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)   |     1 |     3 |         0 | medium   |
| D4  | The Start color slider attempts to edit a locked box                                                 | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:228 (StoatEditor)            |     1 |     1 |         0 | medium   |
| D5  | Add box offers an edit under a locked lane                                                           | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:150 (StoatEditor)            |     1 |     1 |         0 | medium   |
| D6  | Connect snaps to boxes that have been hidden                                                         | apps/guide-stoat/src/steps/27-clipboard/centers.ts:16 (BOX_CENTERS.collect)    |     1 |     5 |         0 | medium   |
| D7  | The dispatch log skips records when switching canvases                                               | apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx:79 (DispatchLog)       |     1 |     2 |         0 | low      |
| D8  | Cancelling a stencil carry can still insert the stencil by click                                     | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:64 (StencilPalette) |     1 |     2 |         0 | medium   |
| D9  | Grid guidance promises relative CSS units the field cannot parse                                     | apps/guide-stoat/src/steps/27-clipboard/GridField.tsx:5 (SPACING_DISPLAY)      |     2 |     1 |         0 | low      |
| D10 | The overview can shrink a box past the main canvas's minimum                                         | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:285 (StoatEditor)            |     2 |     4 |         0 | medium   |
| D11 | A widened sidebar pushes controls outside a narrower editor frame                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:55 (.stoat-body)             |     2 |     1 |         0 | medium   |
| D12 | Canceling a color drag leaves its history entry open for the next drag                               | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:229 (StoatEditor)            |     3 |     1 |         0 | medium   |
| D13 | Two simultaneous stencil carries erase each other's drag ghost                                       | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:50 (StencilPalette) |     3 |     3 |         0 | low      |
| D14 | Narrowing the sidebar hides part of the overview behind a horizontal scrollbar                       | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:289 (StoatEditor)            |     3 |     1 |         0 | low      |
| D15 | Canceling a color drag replaces an off-palette fill with blue instead of restoring the original fill | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)            |     4 |     1 |         0 | medium   |
| D16 | A short viewport can make the dispatch log impossible to scroll                                      | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:101 (.stoat-dispatches)      |     4 |     1 |         0 | medium   |
| D17 | Shift-arrow navigation in Boxes does not extend the selection                                        | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)   |     5 |     1 |         0 | low      |
| D18 | Canceling a stencil drag by switching windows can still insert a box                                 | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:75 (StencilPalette) |     7 |     2 |         0 | medium   |
| D19 | The Escape release watcher survives palette unmount                                                  | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (StencilPalette) |     7 |     5 |         0 | medium   |
| D20 | Holding Enter on a stencil inserts repeated boxes                                                    | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:94 (StencilPalette) |     7 |     1 |         0 | low      |
| D21 | The style picker recalls another box's paint                                                         | apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx:31 (PaintRow)           |     7 |     1 |         0 | medium   |
| D22 | A dropped picture can disappear from the Boxes list                                                  | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:23 (listedOf)        |     7 |     2 |         0 | medium   |
| D23 | The color slider stays at the old swatch throughout a drag                                           | apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:31 (BoxColorSlider) |     8 |     4 |         0 | medium   |
| D24 | An explicit None insert paint becomes the default box color                                          | apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:54 (BoxInsert)           |     8 |     3 |         0 | low      |
| D25 | One stencil release can suppress a different pointer's click                                         | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:72 (StencilPalette) |     8 |     1 |         0 | low      |
| D26 | The overview requires horizontal scrolling in a narrow stacked panel                                 | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:289 (StoatEditor)            |     8 |     1 |         0 | low      |
| D27 | Releasing just outside a stencil button can still insert its box                                     | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:63 (press)          |     9 |     1 |         0 | low      |
| D28 | The last-operation panel covers the Arrange hint on a narrow stage                                   | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:177 (.stoat-last-operation)  |     9 |     1 |         0 | low      |
| D29 | Changing the selected boxes can leave the paint editor working on the old selection                  | apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx:23 (PaintRow)           |    10 |     1 |         0 | medium   |
| D30 | Long box names hide the page column in the Boxes list                                                | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:193 (.stoat-list-row)        |    10 |     2 |         0 | medium   |
| D31 | A color drag can write to the replacement Start box when the box changes mid-drag                    | apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:42 (BoxColorSlider) |    10 |     1 |         0 | low      |
| D32 | Extending a clicked range with the keyboard drops its original anchor                                | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:79 (SelectionList)   |    10 |     2 |         0 | medium   |
| D33 | The guide's stencil placement rule disagrees with insertion into an entered group                    | apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:31 (BoxInsert siteFor)   |    11 |     1 |         0 | low      |
| D34 | A box's declared insertion minimum disappears after creation                                         | apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:52 (BoxInsert commit)    |    11 |     1 |         0 | low      |
