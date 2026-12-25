# devtools.views.registry: saturation

Repeated blind reviews of the area `devtools.views.registry` (10 files, 956 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.42). The next defect should cost about $0.16. `skulkr scour report devtools.views.registry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.34 |    $0.08 |     1.2 |
|   3 | codex  |        5 |   0 |        6 |   1 |   5 |        6.1 |    0.1 |     1.5% | $0.33 |    $0.13 |     1.4 |
|   4 | codex  |        5 |   1 |        7 |   2 |   1 |        7.4 |    0.4 |     9.4% | $0.29 |    $0.16 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        6 |        6.0 |    0.0 |     3.3% |       – |
| all sources | Chao2     |         5 |        7 |        4.0 |    0.4 |    10.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | External selection of another entry in the same collapsed category doesn't reopen it, leaving the selected row hidden and unscrollable | packages/devtools/src/views/RegistryBrowser.tsx:135                        |     1 |     1 | low      |
| D2  | History ops with no targets have their arguments squeezed into the targets column                                                      | packages/devtools/src/views/HistoryView.module.css:107 (op)                |     2 |     3 | low      |
| D3  | History loses its initial batch when React replays the subscription effect                                                             | packages/devtools/src/views/HistoryView.tsx:53 (HistoryView)               |     2 |     3 | medium   |
| D4  | When the selected category moves to a new group, its selected entry is hidden                                                          | packages/devtools/src/views/RegistryBrowser.tsx:134 (RegistryBrowser)      |     2 |     2 | low      |
| D5  | A selection made before the registry data arrives is never scrolled into view                                                          | packages/devtools/src/views/RegistryBrowser.tsx:154 (RegistryBrowser)      |     2 |     3 | low      |
| D6  | The variant list doesn't show the parameters used to compute each state                                                                | packages/devtools/src/views/RegistryEntryDetail.tsx:57 (Variants)          |     2 |     3 | low      |
| D7  | The route gallery story's permutations omit the pressed-button modifier                                                                | packages/devtools/src/views/GestureRoute.stories.tsx:114 (AllPermutations) |     4 |     1 | low      |
