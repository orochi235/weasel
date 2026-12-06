# ui.components.MotifFrame_1: saturation

Repeated blind reviews of the area `ui.components.MotifFrame_1` (13 files, 914 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report ui.components.MotifFrame_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.22 |    $0.02 |     2.1 |
|   3 | codex  |        9 |   1 |       13 |   5 |   7 |       14.2 |    1.2 |     9.5% | $0.18 |    $0.03 |     1.6 |
|   4 | codex  |        8 |   1 |       14 |   4 |   5 |       15.2 |    1.2 |     7.3% | $0.21 |    $0.04 |     1.6 |
|   5 | codex  |        9 |   2 |       16 |   5 |   5 |       18.0 |    2.0 |     8.5% | $0.18 |    $0.05 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       16 |       18.1 |    2.1 |     8.7% |       – |
| all sources | Chao2     |         6 |       16 |        5.0 |    2.1 |     8.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                             | where                                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Toggling `named` between omitted and supplied adds/removes an outer provider, remounting the frame's whole subtree | packages/ui/src/components/MotifFrame/MotifFrame.tsx:46 (DefaultMotif)             |     2 |     4 | medium   |
| D2  | A disabled frame leaves its body interactive; only the root is marked and the title dimmed                         | packages/ui/src/components/MotifFrame/MotifFrame.tsx:101                           |     1 |     5 | medium   |
| D3  | Edge ink can resolve to nearly the same gray as the fill                                                           | packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))    |     2 |     2 | medium   |
| D4  | Translucent fills also make the plaque's text translucent                                                          | packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))    |     2 |     2 | medium   |
| D5  | An empty list of title fragments creates an unnamed group                                                          | packages/ui/src/components/MotifFrame/MotifFrame.tsx:100 (MotifFrame)              |     2 |     1 | low      |
| D6  | The divider ignores tint on both its title and rule                                                                | packages/ui/src/components/MotifFrame/motifs/divider.module.css:8 (.title)         |     2 |     4 | medium   |
| D7  | A long divider title pushes its actions outside a narrow panel                                                     | packages/ui/src/components/MotifFrame/motifs/divider.module.css:19 (.heading)      |     2 |     4 | medium   |
| D8  | The divider announces its decorative line between a heading and its actions                                        | packages/ui/src/components/MotifFrame/motifs/divider.tsx:32 (divider)              |     2 |     1 | low      |
| D9  | A custom rule twisty can overlap the rule and leading control                                                      | packages/ui/src/components/MotifFrame/motifs/rule.module.css:78 (.twisty)          |     2 |     4 | medium   |
| D10 | Plaque drops emphasis inherited from the surrounding frame                                                         | packages/ui/src/components/MotifFrame/motifs/plaque.tsx:34 (plaque)                |     2 |     2 | low      |
| D11 | Plaque ignores the title weight supplied by the frame kind and stance                                              | packages/ui/src/components/MotifFrame/motifs/plaque.module.css:41 (.head)          |     2 |     3 | low      |
| D12 | Plaque's subtle text falls below normal-text contrast on midtone fills                                             | packages/ui/src/components/MotifFrame/motifs/plaque.module.css:21 (.content)       |     2 |     2 | medium   |
| D13 | The edge ink can choose black when only white meets 4.5:1 contrast.                                                | packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (:where(.frame))    |     3 |     2 | medium   |
| D14 | An untitled rule frame does not reserve height for its twisty                                                      | packages/ui/src/components/MotifFrame/motifs/rule.module.css:78 (.twisty)          |     4 |     1 | medium   |
| D15 | Edge ink ignores the backdrop when resolving contrast for translucent tints.                                       | packages/ui/src/components/MotifFrame/MotifFrame.module.css:17 (frame edge ink)    |     5 |     1 | medium   |
| D16 | A dark plaque nested in a light rule frame renders light text on light input backgrounds.                          | packages/ui/src/components/MotifFrame/motifs/plaque.module.css:14 (plaque content) |     5 |     1 | medium   |
