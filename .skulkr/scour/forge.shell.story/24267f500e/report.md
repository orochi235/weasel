# forge.shell.story: saturation

Repeated blind reviews of the area `forge.shell.story` (10 files, 747 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report forge.shell.story` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.13 |        – |     0.1 |
|   2 | codex  |        4 |   4 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.23 |    $0.09 |     1.8 |
|   3 | codex  |        4 |   2 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $0.47 |    $0.14 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |        9.0 |    3.0 |    37.5% |       – |
| all sources | Chao2     |         4 |        6 |        3.0 |    3.0 |    37.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                            | where                                                                                                          | first | codex | severity |
|-----|-----------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The breadcrumb clips its own keyboard focus outline                               | packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)                                                             |     2 |     2 | low      |
| D2  | A globals change leaves a failed in-document story stuck on its error             | packages/forge/src/shell/StoryTrial.tsx:44 (StoryTrial), packages/forge/src/shell/StoryBody.tsx:22 (StoryBody) |     2 |     2 | medium   |
| D3  | An in-document story can have its first intentional null state overwritten        | packages/forge/src/shell/StoryTrial.tsx:35 (StoryTrial)                                                        |     2 |     1 | medium   |
| D4  | A Live comparison stays faulted after changing the argument that caused its error | packages/forge/src/shell/StoryBody.tsx:22 (StoryBody)                                                          |     2 |     1 | medium   |
| D5  | A provisional inline story's initializer can fail outside its story boundary      | packages/forge/src/shell/StoryTrial.tsx:40 (StoryTrial)                                                        |     3 |     1 | medium   |
| D6  | Opening a story from a live index copy replaces the source trial                  | packages/forge/src/shell/IndexTrial.tsx:25 (IndexTrial)                                                        |     3 |     1 | low      |
