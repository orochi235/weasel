# ui.components.PanelCells.render: saturation

Repeated blind reviews of the area `ui.components.PanelCells.render` (10 files, 960 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.3%). The next defect should cost about $0.12. `skulkr scour report ui.components.PanelCells.render` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.40 |    $0.03 |     2.7 |
|   3 | codex  |       13 |   5 |       19 |  11 |   7 |       24.8 |    5.8 |    24.0% | $0.32 |    $0.04 |     2.2 |
|   4 | codex  |       16 |   4 |       23 |   9 |   7 |       27.3 |    4.3 |    13.5% | $0.38 |    $0.05 |     2.8 |
|   5 | codex  |       18 |   5 |       28 |  11 |   5 |       37.7 |    9.7 |    14.7% | $0.42 |    $0.05 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       28 |       38.1 |   10.1 |    15.3% |       – |
| all sources | Chao2     |         6 |       28 |        5.0 |   10.1 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                                          | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Selecting the secondary child of a paired object field in a bar can leave no selection mark. | packages/ui/src/components/PanelCells/selection.tsx:136                        |     1 |     4 | medium   |
| D2  | A large selection throws when drawing a dynamically bounded control.                         | packages/ui/src/components/PanelCells/nodeBounds.ts:74 (leafAcross)            |     2 |     4 | low      |
| D3  | A disabled object row can disable an enabled child inside a nested object.                   | packages/ui/src/components/PanelCells/objectFieldRows.tsx:82 (objectFieldRows) |     2 |     3 | medium   |
| D4  | A bar repeats hidden badges under a section already marked hidden.                           | packages/ui/src/components/PanelCells/panelSections.tsx:198 (drawSection)      |     2 |     4 | medium   |
| D5  | A visible group of paired flags is dimmed when its first flag is hidden.                     | packages/ui/src/components/PanelCells/panelSections.tsx:51 (barSection)        |     2 |     2 | medium   |
| D6  | A mixed-kind selection can edit and reset another kind's read-only property.                 | packages/ui/src/components/PanelCells/sameMeaning.ts:7 (sameMeaning)           |     2 |     3 | medium   |
| D7  | Renaming a union variant hides a common property in mixed-kind selections.                   | packages/ui/src/components/PanelCells/sameMeaning.ts:25 (leafMeaning)          |     2 |     4 | medium   |
| D8  | Numeric fields inside unions, lists, and maps skip per-record bounds.                        | packages/ui/src/components/PanelCells/nodeBounds.ts:20 (boundAt)               |     2 |     3 | medium   |
| D9  | The reset button stays enabled after resetting a dynamically bounded number.                 | packages/ui/src/components/PanelCells/panelCells.ts:133 (panelResets)          |     2 |     3 | medium   |
| D10 | An alias into an external schema writes through the direct row's different schema.           | packages/ui/src/components/PanelCells/panelSource.ts:38 (panelSource)          |     2 |     3 | medium   |
| D11 | Selecting an object alias's field can open the tab containing its target.                    | packages/ui/src/components/PanelCells/selection.tsx:151 (sectionHolds)         |     2 |     3 | medium   |
| D12 | A paired row can reset a property whose renderer opted out.                                  | packages/ui/src/components/PanelCells/panelSections.tsx:88 (labeledRow)        |     2 |     3 | medium   |
| D13 | Regrouping object fields hides a common property in mixed-kind selections.                   | packages/ui/src/components/PanelCells/sameMeaning.ts:17 (membersMeaning)       |     2 |     3 | medium   |
| D14 | Selecting a rendered union field marks the entire union.                                     | packages/ui/src/components/PanelCells/selection.tsx:32 (panelShownPath)        |     2 |     2 | medium   |
| D15 | Writes to dotted object fields bypass numeric bounds.                                        | packages/ui/src/components/PanelCells/nodeBounds.ts:28 (objectAt)              |     3 |     1 | medium   |
| D16 | A hidden tab shown for schema editing has neither a hidden badge nor dimming.                | packages/ui/src/components/PanelCells/panelSections.tsx:217 (placed)           |     3 |     1 | medium   |
| D17 | Nested fields of an object alias cannot be selected independently of the target.             | packages/ui/src/components/PanelCells/selection.tsx:34 (panelShownPath)        |     3 |     1 | medium   |
| D18 | Selection marking can mark an alias instead of the exact target row.                         | packages/ui/src/components/PanelCells/selection.tsx:27 (panelShownPath)        |     3 |     2 | medium   |
| D19 | Block and heading controls lose their per-row reset.                                         | packages/ui/src/components/PanelCells/panelSections.tsx:166 (rowsSection)      |     3 |     2 | medium   |
| D20 | A disabled object alias can still edit its target's fields.                                  | packages/ui/src/components/PanelCells/panelCells.ts:81 (leafContext)           |     4 |     2 | medium   |
| D21 | An object pair can show a selection mark for a field that rendered nothing.                  | packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)          |     4 |     1 | medium   |
| D22 | Action aliases lose the target's pressed state.                                              | packages/ui/src/components/PanelCells/panelCells.ts:84 (leafContext)           |     4 |     1 | medium   |
| D23 | After selection changes, a bar paint editor can recall another node's gradient.              | packages/ui/src/components/PanelCells/renderLeaf.tsx:60 (renderBuiltin)        |     4 |     1 | medium   |
| D24 | Concurrent object field changes clamp against stale sibling values.                          | packages/ui/src/components/PanelCells/nodeBounds.ts:31 (objectAt)              |     5 |     1 | medium   |
| D25 | A tooltip difference hides an otherwise compatible enum in a mixed-kind selection.           | packages/ui/src/components/PanelCells/sameMeaning.ts:10 (leafMeaning)          |     5 |     1 | low      |
| D26 | Resettable bar sections lack a section reset.                                                | packages/ui/src/components/PanelCells/panelSections.tsx:44 (barSection)        |     5 |     1 | medium   |
| D27 | A collapsed first field can prevent selection marking on a visible object row.               | packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)          |     5 |     1 | medium   |
| D28 | Deduplicating selection marks can change which row opens and scrolls into view.              | packages/ui/src/components/PanelCells/selection.tsx:144 (panelMarkedPaths)     |     5 |     1 | medium   |
