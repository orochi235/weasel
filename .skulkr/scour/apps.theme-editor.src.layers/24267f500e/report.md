# apps.theme-editor.src.layers: saturation

Repeated blind reviews of the area `apps.theme-editor.src.layers` (5 files, 804 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr ledger report apps.theme-editor.src.layers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.07 |     0.2 |
|   3 | codex  |        6 |   6 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $0.44 |    $0.07 |     1.3 |
|   4 | codex  |       11 |  11 |       19 |  19 |   0 |      147.3 |  128.3 |    96.4% | $0.47 |    $0.06 |     3.7 |
|   5 | codex  |        6 |   3 |       22 |  19 |   3 |       70.1 |   48.1 |    70.4% | $0.44 |    $0.07 |     2.5 |
|   6 | codex  |       11 |   1 |       23 |  13 |   7 |       33.1 |   10.1 |    29.7% | $0.49 |    $0.09 |     3.1 |
|   7 | codex  |        8 |   1 |       24 |  14 |   2 |       66.0 |   42.0 |    30.4% | $0.46 |    $0.10 |     2.7 |
|   8 | codex  |       11 |   4 |       28 |  17 |   2 |       91.2 |   63.2 |    29.9% | $0.50 |    $0.11 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       36.2 |   16.2 |    17.2% |       – |
| all sources | Chao2     |        22 |       30 |        8.0 |   51.5 |    30.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Turning "Varies by <axis>" off and back on rewrites a non-mode variation as a mode variation                                                                               | apps/theme-editor/src/layers/SemanticDrawer.tsx:186 (setVaries)           |     2 |     1 | low      |
| D2  | Scale parameter sliders clamp a theme's own value when it falls outside their fixed ranges                                                                                 | apps/theme-editor/src/layers/ScalesLayer.tsx:22 (PARAMS)                  |     – |     0 | low      |
| D3  | A negative px value in a scale draws a full-width ladder bar                                                                                                               | apps/theme-editor/src/layers/ScalesLayer.tsx:126 (ScaleSection)           |     – |     0 | low      |
| D4  | Turning variation off collapses the rule to the displayed branch, so its other branch values are lost from the draft and are not restored when variation is turned back on | apps/theme-editor/src/layers/SemanticDrawer.tsx:181 (setVaries)           |     2 |     1 | low      |
| D5  | Turning off variation can leave the rule still varying                                                                                                                     | apps/theme-editor/src/layers/SemanticDrawer.tsx:190 (SemanticDrawer)      |     3 |     1 | medium   |
| D6  | The rule-kind picker offers choices that silently write a different rule from the one picked                                                                               | apps/theme-editor/src/layers/SemanticDrawer.tsx:225 (SemanticDrawer)      |     3 |     1 | medium   |
| D7  | An unmeasured contrast check makes a measured passing ratio display as a failure                                                                                           | apps/theme-editor/src/layers/SemanticsLayer.tsx:22 (contrastText)         |     3 |     1 | low      |
| D8  | The hue-gap readout interprets typed degrees as a share                                                                                                                    | apps/theme-editor/src/palette/ConstraintsPanel.tsx:78 (ConstraintsPanel)  |     3 |     1 | medium   |
| D9  | Scale sliders prevent entering valid values beyond the current track                                                                                                       | apps/theme-editor/src/layers/ScalesLayer.tsx:51 (ScaleParam)              |     3 |     1 | medium   |
| D10 | The semantic editor offers ramp steps that do not exist in the edited mode                                                                                                 | apps/theme-editor/src/layers/SemanticsLayer.tsx:31 (SemanticsLayer)       |     3 |     1 | medium   |
| D11 | The variation shelf can restore branches discarded by Undo                                                                                                                 | apps/theme-editor/src/layers/SemanticDrawer.tsx:202 (SemanticDrawer)      |     4 |     3 | medium   |
| D12 | Switching a flat step rule to an incompatible ramp writes an empty step                                                                                                    | apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)          |     4 |     5 | medium   |
| D13 | Canceling a scale slider drag leaves the edited scale committed                                                                                                            | apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)              |     4 |     3 | medium   |
| D14 | The scale ladder can show a failing density with no explanation                                                                                                            | apps/theme-editor/src/layers/ScalesLayer.tsx:179 (ScalesLayer)            |     4 |     2 | medium   |
| D15 | Offset origin picker omits valid ramp steps                                                                                                                                | apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)          |     4 |     4 | medium   |
| D16 | A valid ramp-step contrast surface is flagged as an unknown name                                                                                                           | apps/theme-editor/src/layers/SemanticDrawer.tsx:84 (AgainstRow)           |     4 |     4 | low      |
| D17 | A broken reference leaves the semantic table describing the old rule                                                                                                       | apps/theme-editor/src/layers/SemanticsLayer.tsx:33 (SemanticsLayer)       |     4 |     1 | medium   |
| D18 | Canceling a constraint slider drag leaves the edited gate committed                                                                                                        | apps/theme-editor/src/palette/ConstraintsPanel.tsx:101 (ConstraintsPanel) |     4 |     3 | medium   |
| D19 | Min contrast silently clamps a typed 8:1 gate to 7:1                                                                                                                       | apps/theme-editor/src/palette/ConstraintsPanel.tsx:98 (ConstraintsPanel)  |     4 |     2 | medium   |
| D20 | The default hue gate readout rounds away part of the active threshold                                                                                                      | apps/theme-editor/src/palette/ConstraintsPanel.tsx:81 (ConstraintsPanel)  |     4 |     5 | low      |
| D21 | Fractional scale parameters are shown as whole numbers                                                                                                                     | apps/theme-editor/src/layers/ScalesLayer.tsx:56 (ScaleParam)              |     4 |     3 | low      |
| D22 | Undoing a variation restore loses the branches from the next restore                                                                                                       | apps/theme-editor/src/layers/SemanticDrawer.tsx:223 (SemanticDrawer)      |     5 |     1 | medium   |
| D23 | Drawer omits the mode where a semantic produced no token                                                                                                                   | apps/theme-editor/src/layers/SemanticDrawer.tsx:302 (SemanticDrawer)      |     5 |     4 | low      |
| D24 | Offset picker offers semantics with no ramp position                                                                                                                       | apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)          |     5 |     1 | medium   |
| D25 | Fractional offset input disables its own editor                                                                                                                            | apps/theme-editor/src/layers/SemanticDrawer.tsx:158 (RuleFields)          |     6 |     1 | medium   |
| D26 | An undone scale edit loses its place in redo when a later scale slider drag is canceled                                                                                    | apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)              |     7 |     1 | medium   |
| D27 | Undoing a flatten leaves a stale second variation switch that duplicates the rule                                                                                          | apps/theme-editor/src/layers/SemanticDrawer.tsx:219 (SemanticDrawer)      |     8 |     1 | medium   |
| D28 | One scale slider drag can create multiple undo steps                                                                                                                       | apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)              |     8 |     1 | medium   |
| D29 | Typing a fractional color count changes the generator inputs until reload                                                                                                  | apps/theme-editor/src/palette/ConstraintsPanel.tsx:47 (ConstraintsPanel)  |     8 |     1 | medium   |
| D30 | One palette constraint slider drag can create multiple undo steps                                                                                                          | apps/theme-editor/src/palette/ConstraintsPanel.tsx:48 (ConstraintsPanel)  |     8 |     1 | medium   |
