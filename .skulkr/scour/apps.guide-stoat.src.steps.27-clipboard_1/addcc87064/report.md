# apps.guide-stoat.src.steps.27-clipboard_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.27-clipboard_1` (15 files, 1180 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report apps.guide-stoat.src.steps.27-clipboard_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.32 |    $0.04 |     2.0 |
|   2 | codex  |        8 |   3 |       11 |   6 |   5 |       12.8 |    1.8 |    14.1% | $0.36 |    $0.06 |     1.7 |
|   3 | codex  |        8 |   3 |       14 |   7 |   4 |       18.1 |    4.1 |    18.6% | $0.45 |    $0.08 |     2.0 |
|   4 | codex  |        7 |   2 |       16 |   8 |   3 |       24.0 |    8.0 |    20.6% | $0.45 |    $0.10 |     1.9 |
|   5 | codex  |        5 |   1 |       17 |   9 |   2 |       33.2 |   16.2 |    22.5% | $0.35 |    $0.11 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       33.2 |   16.2 |    22.5% |       – |
| all sources | Chao2     |         5 |       17 |        5.0 |   16.2 |    22.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Start's color slider reports blue for gradients and missing boxes                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)            |     1 |     3 | medium   |
| D2  | Hiding a page in Paint order leaves its paper and caption visible                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:110 (StoatEditor)            |     1 |     5 | medium   |
| D3  | Clicking a locked or hidden box row clears the current selection                                     | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)   |     1 |     3 | medium   |
| D4  | The Start color slider attempts to edit a locked box                                                 | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:228 (StoatEditor)            |     1 |     1 | medium   |
| D5  | Add box offers an edit under a locked lane                                                           | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:150 (StoatEditor)            |     1 |     1 | medium   |
| D6  | Connect snaps to boxes that have been hidden                                                         | apps/guide-stoat/src/steps/27-clipboard/centers.ts:16 (BOX_CENTERS.collect)    |     1 |     5 | medium   |
| D7  | The dispatch log skips records when switching canvases                                               | apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx:79 (DispatchLog)       |     1 |     2 | low      |
| D8  | Cancelling a stencil carry can still insert the stencil by click                                     | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:64 (StencilPalette) |     1 |     2 | medium   |
| D9  | Grid guidance promises relative CSS units the field cannot parse                                     | apps/guide-stoat/src/steps/27-clipboard/GridField.tsx:5 (SPACING_DISPLAY)      |     2 |     1 | low      |
| D10 | The overview can shrink a box past the main canvas's minimum                                         | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:285 (StoatEditor)            |     2 |     4 | medium   |
| D11 | A widened sidebar pushes controls outside a narrower editor frame                                    | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:55 (.stoat-body)             |     2 |     1 | medium   |
| D12 | Canceling a color drag leaves its history entry open for the next drag                               | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:229 (StoatEditor)            |     3 |     1 | medium   |
| D13 | Two simultaneous stencil carries erase each other's drag ghost                                       | apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:50 (StencilPalette) |     3 |     3 | low      |
| D14 | Narrowing the sidebar hides part of the overview behind a horizontal scrollbar                       | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:289 (StoatEditor)            |     3 |     1 | low      |
| D15 | Canceling a color drag replaces an off-palette fill with blue instead of restoring the original fill | apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)            |     4 |     1 | medium   |
| D16 | A short viewport can make the dispatch log impossible to scroll                                      | apps/guide-stoat/src/steps/27-clipboard/Stoat.css:101 (.stoat-dispatches)      |     4 |     1 | medium   |
| D17 | Shift-arrow navigation in Boxes does not extend the selection                                        | apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)   |     5 |     1 | low      |
