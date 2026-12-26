# apps.guide-stoat.src.steps.31-themes_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.31-themes_2` (4 files, 1011 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report apps.guide-stoat.src.steps.31-themes_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.24 |    $0.05 |     1.5 |
|   2 | codex     |        4 |   1 |        6 |   3 |   3 |        6.8 |    0.8 |    11.1% | $0.45 |    $0.11 |     1.9 |
|   3 | codex     |        4 |   0 |        6 |   1 |   3 |        6.1 |    0.1 |     1.9% | $0.34 |    $0.17 |     1.4 |
|   4 | carryover |        1 |   1 |        7 |   2 |   3 |        7.5 |    0.5 |     7.1% | $0.15 |    $0.17 |     0.1 |
|   5 | codex     |        2 |   2 |        9 |   4 |   3 |       11.1 |    2.1 |    18.2% | $0.41 |    $0.18 |     1.6 |
|   6 | codex     |        4 |   3 |       12 |   6 |   4 |       15.8 |    3.8 |    23.7% | $0.62 |    $0.18 |     2.8 |
|   7 | codex     |        6 |   4 |       16 |   9 |   4 |       24.7 |    8.7 |    30.1% | $0.44 |    $0.17 |     2.0 |
|   8 | codex     |        4 |   2 |       18 |  11 |   3 |       35.6 |   17.6 |    34.0% | $0.47 |    $0.17 |     2.1 |
|   9 | codex     |        5 |   1 |       19 |   9 |   6 |       25.0 |    6.0 |    22.0% | $0.47 |    $0.19 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        1 |          – |      – |        – |       – |
| codex             | Chao2     |         5 |       12 |       18.5 |    6.5 |    27.5% |       – |
| all sources       | Chao2     |         9 |       19 |        9.0 |   18.0 |    48.6% |       – |
| codex × carryover | Chapman   |         – |       19 |       37.0 |   18.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                     | first | codex | carryover | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Connect can snap to a center its drop picker will reject                                                                                             | apps/guide-stoat/src/steps/31-themes/connect.ts:71 (connectAction.start)  |     1 |     2 |         0 | medium   |
| D2  | Modified handle clicks are claimed without a matching binding                                                                                        | apps/guide-stoat/src/steps/31-themes/connect.ts:122 (connectContribution) |     1 |     2 |         0 | low      |
| D3  | Resizing through the overview bypasses Stoat's minimum box size                                                                                      | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:263 (StoatEditor)          |     1 |     3 |         0 | medium   |
| D4  | The paint controls remain editable when a selected box is locked                                                                                     | apps/guide-stoat/src/steps/31-themes/StylePanel.tsx:32 (PaintRow)         |     1 |     1 |         0 | low      |
| D5  | Hiding a page in the tree leaves its paper visible                                                                                                   | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:127 (StoatEditor)          |     1 |     3 |         0 | medium   |
| D6  | A hidden box still attracts a connection drag because its center is still collected as a snap target                                                 | apps/guide-stoat/src/steps/31-themes/centers.ts:16 (BOX_CENTERS.collect)  |     2 |     2 |         0 | medium   |
| D7  | A connection dropped on a touching or overlapping box writes a link node whose path is null, so it is saved and undoable but never drawn or pickable | apps/guide-stoat/src/steps/31-themes/connect.ts:90 (connect action onEnd) |     4 |     0 |         1 | medium   |
| D8  | Next page can navigate to paper the editor has hidden                                                                                                | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)          |     5 |     3 |         0 | medium   |
| D9  | Shift has no effect on a connection drag                                                                                                             | apps/guide-stoat/src/steps/31-themes/connect.ts:76 (connectAction)        |     5 |     5 |         0 | medium   |
| D10 | The overview crops ordinary multi-page documents                                                                                                     | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:194 (StoatEditor)          |     6 |     1 |         0 | medium   |
| D11 | Opening a document keeps the previous document's ruler guides                                                                                        | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)          |     6 |     1 |         0 | medium   |
| D12 | The Commands palette offers a handle command that does nothing                                                                                       | apps/guide-stoat/src/steps/31-themes/connect.ts:107 (grabHandleAction)    |     6 |     1 |         0 | low      |
| D13 | Hidden pages keep their captions                                                                                                                     | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:189 (StoatEditor)          |     7 |     1 |         0 | medium   |
| D14 | A connection can commit after its source box has been replaced                                                                                       | apps/guide-stoat/src/steps/31-themes/connect.ts:91 (connectAction.onEnd)  |     7 |     2 |         0 | medium   |
| D15 | A ruler guide can prevent a drop over a box from creating a link                                                                                     | apps/guide-stoat/src/steps/31-themes/connect.ts:93 (connectAction.onEnd)  |     7 |     2 |         0 | medium   |
| D16 | Releasing a connection drag on the source can link a box underneath it                                                                               | apps/guide-stoat/src/steps/31-themes/connect.ts:65 (connectAction.start)  |     7 |     2 |         0 | medium   |
| D17 | A missed pointer release lets the connection drag commit a link to whatever box the mouse returns over                                               | apps/guide-stoat/src/steps/31-themes/connect.ts:92 (connectAction.onEnd)  |     8 |     1 |         0 | low      |
| D18 | Releasing a connection drag outside the canvas can link to a box clipped by the viewport                                                             | apps/guide-stoat/src/steps/31-themes/connect.ts:93 (connectAction.onEnd)  |     8 |     1 |         0 | medium   |
| D19 | Ruler guides are ignored when editing in the overview                                                                                                | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:279 (StoatEditor)          |     9 |     1 |         0 | medium   |
