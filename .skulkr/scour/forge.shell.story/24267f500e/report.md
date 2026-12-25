# forge.shell.story: saturation

Repeated blind reviews of the area `forge.shell.story` (10 files, 747 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report forge.shell.story` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.13 |        – |     0.1 |
|   2 | codex  |        4 |   4 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.23 |    $0.09 |     1.8 |
|   3 | codex  |        4 |   2 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $0.47 |    $0.14 |     1.7 |
|   4 | codex  |        5 |   5 |       11 |   9 |   2 |       26.2 |   15.2 |    60.3% | $0.30 |    $0.10 |     1.1 |
|   5 | codex  |        5 |   4 |       15 |  12 |   3 |       34.2 |   19.2 |    59.3% | $0.43 |    $0.10 |     2.1 |
|   6 | codex  |        4 |   2 |       17 |  13 |   3 |       40.5 |   23.5 |    54.1% | $0.41 |    $0.12 |     1.8 |
|   7 | codex  |        4 |   2 |       19 |  14 |   4 |       40.0 |   21.0 |    49.2% | $0.46 |    $0.13 |     1.8 |
|   8 | codex  |        4 |   0 |       19 |  11 |   7 |       26.6 |    7.6 |    31.0% | $0.51 |    $0.15 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       16.9 |    3.9 |    23.4% |       – |
| all sources | Chao2     |         9 |       19 |        8.0 |    7.7 |    31.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                   | where                                                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The breadcrumb clips its own keyboard focus outline                                      | packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)                                                             |     2 |     2 | low      |
| D2  | A globals change leaves a failed in-document story stuck on its error                    | packages/forge/src/shell/StoryTrial.tsx:44 (StoryTrial), packages/forge/src/shell/StoryBody.tsx:22 (StoryBody) |     2 |     2 | medium   |
| D3  | An in-document story can have its first intentional null state overwritten               | packages/forge/src/shell/StoryTrial.tsx:35 (StoryTrial)                                                        |     2 |     1 | medium   |
| D4  | A Live comparison stays faulted after changing the argument that caused its error        | packages/forge/src/shell/StoryBody.tsx:22 (StoryBody)                                                          |     2 |     1 | medium   |
| D5  | A provisional inline story's initializer can fail outside its story boundary             | packages/forge/src/shell/StoryTrial.tsx:40 (StoryTrial)                                                        |     3 |     1 | medium   |
| D6  | Opening a story from a live index copy replaces the source trial                         | packages/forge/src/shell/IndexTrial.tsx:25 (IndexTrial)                                                        |     3 |     1 | low      |
| D7  | A generation change can briefly show an empty replacement iframe                         | packages/forge/src/shell/FrameView.tsx:172 (FrameView)                                                         |     4 |     2 | low      |
| D8  | Narrow trial titles can hide the story name and breadcrumb controls                      | packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)                                                             |     4 |     5 | medium   |
| D9  | Third-level globals never get a toolbar control                                          | packages/forge/src/shell/GlobalsToolbar.tsx:83 (GlobalsToolbar)                                                |     4 |     1 | low      |
| D10 | Story answers receive different globals from the story they describe                     | packages/forge/src/shell/StoryTrial.tsx:69 (StoryTrial)                                                        |     4 |     2 | medium   |
| D11 | A comparison copy reports its render failure as the primary story's                      | packages/forge/src/shell/StoryTrial.tsx:110 (StoryTrial)                                                       |     4 |     1 | medium   |
| D12 | Framed story actions can be pressed before there is a story to receive them              | packages/forge/src/shell/FrameView.tsx:186 (FrameView)                                                         |     5 |     1 | medium   |
| D13 | Back can leave a trial on the story that replaced its index                              | packages/forge/src/shell/IndexTrial.tsx:30 (IndexTrial)                                                        |     5 |     1 | medium   |
| D14 | URL reads discard JSON knob changes involving explicit undefined fields                  | packages/forge/src/shell/RouteKnobs.tsx:54 (KnobSync)                                                          |     5 |     2 | medium   |
| D15 | A loaded story that initializes to null is initialized twice                             | packages/forge/src/shell/StoryTrial.tsx:38 (StoryTrial)                                                        |     5 |     1 | low      |
| D16 | A story state intentionally cleared to null is seeded again when its trial body remounts | packages/forge/src/shell/StoryTrial.tsx:38 (StoryTrial)                                                        |     6 |     1 | medium   |
| D17 | Story initializers run before the knobs from a deep link are applied                     | packages/forge/src/shell/RouteKnobs.tsx:55 (KnobSync)                                                          |     6 |     2 | medium   |
| D18 | Replacing a story's config clears the trial's global pins                                | packages/forge/src/shell/StoryTrial.tsx:60 (StoryTrial)                                                        |     7 |     2 | medium   |
| D19 | A framed lens copy can paint two different themes                                        | packages/forge/src/shell/FrameView.tsx:192 (FrameView)                                                         |     7 |     1 | low      |
