# ui.components.PanelCells.cells: saturation

Repeated blind reviews of the area `ui.components.PanelCells.cells` (7 files, 900 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report ui.components.PanelCells.cells` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.36 |    $0.06 |     1.7 |
|   3 | codex  |        9 |   3 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.42 |    $0.08 |     2.0 |
|   4 | codex  |        6 |   2 |       14 |   7 |   4 |       18.6 |    4.6 |    21.1% | $0.33 |    $0.09 |     1.3 |
|   5 | codex  |        5 |   1 |       15 |   8 |   1 |       26.2 |   11.2 |    26.0% | $0.32 |    $0.11 |     1.3 |
|   6 | codex  |        8 |   2 |       17 |   9 |   1 |       32.0 |   15.0 |    22.7% | $0.35 |    $0.11 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       37.3 |   19.3 |    24.8% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |   19.3 |    24.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                       | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Path writer clones arrays with iterable spread, so editing one index fills holes in a sparse array (and in nested arrays along the path) with own undefined entries                                                          | packages/ui/src/components/PanelCells/model.ts:268 (path writer)             |     – |     0 | low      |
| D2  | A fused flag cell is marked hidden only when all its flags are hidden and its per-segment properties carry no hidden state, so a hidden flag shown for inspection loses its hidden indicator when paired with a visible flag | packages/ui/src/components/PanelCells/cells.tsx:116                          |     1 |     1 | low      |
| D3  | Multi-kind intersection can write an alias to the wrong path                                                                                                                                                                 | packages/ui/src/components/PanelCells/model.ts:252 (effectiveSections)       |     2 |     5 | medium   |
| D4  | Root-level pairs can cross a section boundary                                                                                                                                                                                | packages/ui/src/components/PanelCells/model.ts:164 (flatten)                 |     2 |     4 | low      |
| D5  | Fusing toggle flags drops each flag's disabled reason                                                                                                                                                                        | packages/ui/src/components/PanelCells/cells.tsx:170 (FlagBar)                |     2 |     4 | medium   |
| D6  | Moving an object field into a heading removes its selection target                                                                                                                                                           | packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)         |     2 |     3 | medium   |
| D7  | Object bars lose selection marks for flags after the first                                                                                                                                                                   | packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)         |     2 |     3 | low      |
| D8  | A shared action is pressed when only one kind's active condition holds                                                                                                                                                       | packages/ui/src/components/PanelCells/conditions.ts:63 (conditionedSections) |     2 |     4 | medium   |
| D9  | Resettable sections inside an object offer no section reset                                                                                                                                                                  | packages/ui/src/components/PanelCells/ObjectLeaf.tsx:100 (ObjectLeaf)        |     2 |     1 | medium   |
| D10 | Long unbroken row labels overlap the controls                                                                                                                                                                                | packages/ui/src/components/PanelCells/PanelCells.module.css:45 (.rowLabel)   |     2 |     1 | low      |
| D11 | Paired toggles can edit a readout object                                                                                                                                                                                     | packages/ui/src/components/PanelCells/cells.tsx:89 (isFlagCell)              |     3 |     4 | medium   |
| D12 | Canceling a flag sweep replaces mixed values with false                                                                                                                                                                      | packages/ui/src/components/PanelCells/cells.tsx:177 (FlagBar)                |     3 |     1 | medium   |
| D13 | A kind's condition reads other kinds' records with its own defaults                                                                                                                                                          | packages/ui/src/components/PanelCells/conditions.ts:60 (conditionedSections) |     3 |     1 | medium   |
| D14 | Soloing a flag leaves siblings with mixed values on in part of the selection instead of turning them off everywhere                                                                                                          | packages/ui/src/components/PanelCells/cells.tsx:180 (FlagBar)                |     4 |     1 | medium   |
| D15 | An object field lifted into a section heading loses its hidden mark                                                                                                                                                          | packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)         |     4 |     2 | medium   |
| D16 | Conditions miss the defaults shown by nested object fields, so a condition is judged against a missing value while the panel displays the field's default                                                                    | packages/ui/src/components/PanelCells/conditions.ts:18 (selectionJudge)      |     5 |     1 | medium   |
| D17 | Hidden fields fused into an object's bar lose their hidden marker                                                                                                                                                            | packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)         |     6 |     1 | medium   |
| D18 | Keep-hidden mode marks a shared field hidden even when a selected kind shows it                                                                                                                                              | packages/ui/src/components/PanelCells/conditions.ts:62 (conditionedSections) |     6 |     1 | low      |
