# labkit.trial.chrome: saturation

Repeated blind reviews of the area `labkit.trial.chrome` (12 files, 788 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report labkit.trial.chrome` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        3 |   2 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.46 |    $0.20 |     2.0 |
|   3 | codex  |        5 |   3 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.36 |    $0.16 |     1.6 |
|   4 | codex  |        4 |   0 |        6 |   2 |   2 |        6.8 |    0.8 |     9.2% | $0.39 |    $0.22 |     1.7 |
|   5 | codex  |        3 |   0 |        6 |   1 |   3 |        6.1 |    0.1 |     2.5% | $0.32 |    $0.28 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        7 |        7.6 |    0.6 |     7.4% |       – |
| all sources | Chao2     |         6 |        7 |        5.0 |    0.6 |     7.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                | where                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Undocking or docking a sidebar section remounts its body through a different subtree, losing local component state                                                                    | packages/labkit/src/trial/TrialChrome.tsx:200                  |     – |     0 | medium   |
| D2  | Undocking every sidebar section leaves an empty docked pane and resize seam taking up width, because the pane is kept from the count of all contributions rather than the docked ones | packages/labkit/src/trial/TrialChrome.tsx:199                  |     1 |     5 | medium   |
| D3  | Hiding a torn-out sidebar section leaves its workspace tile behind with no way to dock it                                                                                             | packages/labkit/src/trial/TrialChrome.tsx:204 (TrialChrome)    |     2 |     2 | medium   |
| D4  | TrialChrome accepts a draft writer prop that it silently ignores                                                                                                                      | packages/labkit/src/trial/TrialChrome.tsx:166 (TrialChrome)    |     2 |     4 | low      |
| D5  | Wheel input over an annotation can zoom another camera in the same trial                                                                                                              | packages/labkit/src/trial/TrialContexts.tsx:64 (TrialContexts) |     3 |     1 | medium   |
| D6  | An instrument cannot hide its visible title by returning null                                                                                                                         | packages/labkit/src/trial/TrialTitleBar.tsx:23 (TrialTitleBar) |     3 |     2 | low      |
| D7  | Invalid combinations of camera capabilities typecheck and crash trial creation                                                                                                        | packages/labkit/src/trial/homeView.ts:24 (cameraOf)            |     3 |     2 | medium   |
