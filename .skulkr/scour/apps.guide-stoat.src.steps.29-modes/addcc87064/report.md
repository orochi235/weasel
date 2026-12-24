# apps.guide-stoat.src.steps.29-modes: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.29-modes` (10 files, 488 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.34). The next defect should cost about $0.15. `skulkr scour report apps.guide-stoat.src.steps.29-modes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.9 |
|   2 | codex  |        4 |   1 |        4 |   1 |   3 |        4.1 |    0.1 |     2.0% | $0.26 |    $0.11 |     0.9 |
|   3 | codex  |        4 |   1 |        5 |   1 |   2 |        5.2 |    0.2 |     3.0% | $0.33 |    $0.15 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        5 |        5.2 |    0.2 |     3.0% |       – |
| all sources | Chao2     |         3 |        5 |        3.0 |    0.2 |     3.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                              | where                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | History rows offer jumps that the scene refuses during mode editing | apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx:16 (HistoryPanel) |     1 |     3 | low      |
| D2  | Drawing an open path increments the Connectors count                | apps/guide-stoat/src/steps/29-modes/Modes.tsx:92 (ModesEditor)         |     1 |     3 | medium   |
| D3  | Short viewports collapse the history list                           | apps/guide-stoat/src/steps/29-modes/Modes.css:22 (.modes-history)      |     1 |     2 | medium   |
| D4  | The Allows readout omits navigation in Connect and Path Edit        | apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx:15 (allowsText)    |     2 |     2 | low      |
| D5  | A selected group can enter Path Edit without a path                 | apps/guide-stoat/src/steps/29-modes/modeDefs.ts:41 (entryTargetFor)    |     3 |     1 | medium   |
