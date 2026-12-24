# apps.guide-stoat.src.steps.25-followers_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.25-followers_1` (13 files, 1005 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.37). The next defect should cost about $0.10. `skulkr scour report apps.guide-stoat.src.steps.25-followers_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.22 |    $0.03 |     1.6 |
|   2 | codex  |        7 |   5 |       12 |  10 |   2 |       24.5 |   12.5 |    51.0% | $0.41 |    $0.05 |     1.7 |
|   3 | codex  |        8 |   0 |       12 |   3 |   8 |       12.4 |    0.4 |     3.7% | $0.44 |    $0.09 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       12 |       12.4 |    0.4 |     3.7% |       – |
| all sources | Chao2     |         3 |       12 |        3.0 |    0.4 |     3.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Start color slider reports a swatch that the box does not have               | apps/guide-stoat/src/steps/25-followers/Stoat.tsx:212 (StoatEditor)          |     1 |     2 | medium   |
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
