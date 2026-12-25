# labkit.trial.body: saturation

Repeated blind reviews of the area `labkit.trial.body` (7 files, 715 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report labkit.trial.body` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.36 |    $0.10 |     1.5 |
|   3 | codex  |        4 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $0.38 |    $0.13 |     1.5 |
|   4 | codex  |        3 |   1 |        8 |   6 |   0 |       19.3 |   11.3 |    44.1% | $0.34 |    $0.15 |     1.3 |
|   5 | codex  |        5 |   2 |       10 |   6 |   2 |       17.2 |    7.2 |    30.3% | $0.37 |    $0.16 |     1.5 |
|   6 | codex  |        3 |   0 |       10 |   5 |   2 |       15.2 |    5.2 |    21.6% | $0.33 |    $0.19 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       11 |       18.7 |    7.7 |    25.7% |       – |
| all sources | Chao2     |         7 |       11 |        6.0 |    7.7 |    25.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                      | where                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | marksFirst uses the stale render-time marks.moves snapshot, so undo skips a newer annotation and undoes an older instrument edit                                                                            | packages/labkit/src/trial/trialUndo.ts:77 (marksFirst)                |     – |     0 | medium   |
| D2  | FloatSidebar checks the global document for focus falling back to the body, so in a same-origin iframe focus recovery is skipped after undocking a section and Escape may not reach the open settings panel | packages/labkit/src/trial/FloatSidebar.tsx:48                         |     1 |     1 | low      |
| D3  | Replacing an instrument under the same name reuses its previous render hook state                                                                                                                           | packages/labkit/src/trial/Trial.tsx:57 (Trial)                        |     2 |     1 | medium   |
| D4  | Floating settings can extend beyond the viewport on narrow screens                                                                                                                                          | packages/labkit/src/trial/Trial.less:185 (lk-float-sidebar__body)     |     2 |     5 | medium   |
| D5  | The title-bar action group fails to align to the trailing edge in RTL                                                                                                                                       | packages/labkit/src/trial/Trial.less:153 (lk-trial__titlebar-actions) |     2 |     3 | low      |
| D6  | The default Trial story presents buttons that cannot perform their actions                                                                                                                                  | packages/labkit/src/trial/Trial.stories.tsx:40 (Harness)              |     2 |     2 | low      |
| D7  | Switching the id of a mounted Trial can save the previous trial's marks to the new record                                                                                                                   | packages/labkit/src/trial/Trial.tsx:57 (Trial)                        |     3 |     3 | medium   |
| D8  | A trial with a missing instrument cannot become the focused trial by clicking it                                                                                                                            | packages/labkit/src/trial/MissingTrial.tsx:21 (MissingTrial)          |     3 |     1 | low      |
| D9  | A trial waiting for its marks cannot be closed from its tile                                                                                                                                                | packages/labkit/src/trial/Trial.tsx:55 (Trial)                        |     4 |     1 | medium   |
| D10 | Tearing out the last floating section drops keyboard focus                                                                                                                                                  | packages/labkit/src/trial/FloatSidebar.tsx:47 (FloatSidebar)          |     5 |     1 | medium   |
| D11 | Missing-trial diagnostics can clip the name they are meant to identify                                                                                                                                      | packages/labkit/src/trial/Trial.less:112 (.lk-trial--unknown)         |     5 |     2 | low      |
