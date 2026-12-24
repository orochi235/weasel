# ui.components.PanelCells.render: saturation

Repeated blind reviews of the area `ui.components.PanelCells.render` (10 files, 960 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D30 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report ui.components.PanelCells.render` rewrites this file from the ledger.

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
|   6 | codex  |        7 |   7 |       35 |  18 |   5 |       62.0 |   27.0 |    23.8% | $0.41 |    $0.06 |     1.6 |
|   7 | codex  |        5 |   1 |       36 |  15 |   9 |       46.7 |   10.7 |    17.1% | $0.33 |    $0.06 |     1.1 |
|   8 | codex  |        6 |   0 |       36 |  12 |   9 |       43.0 |    7.0 |    12.5% | $0.33 |    $0.07 |     1.0 |
|   9 | codex  |       10 |   4 |       40 |  15 |   8 |       52.5 |   12.5 |    14.9% | $0.42 |    $0.08 |     1.7 |
|  10 | codex  |        8 |   2 |       42 |  16 |   9 |       54.8 |   12.8 |    14.7% | $0.35 |    $0.08 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       16.5 |    2.5 |     9.9% |       – |
| all sources | Chao2     |        11 |       42 |       10.0 |   12.9 |    14.8% |       – |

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
| D29 | Editing one map entry can silently clamp an untouched dotted key                             | packages/ui/src/components/PanelCells/nodeBounds.ts:72 (mapAt)                 |     6 |     4 | medium   |
| D30 | Bounds on a sibling use its proposed value even when that sibling is clamped                 | packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)              |     6 |     5 | medium   |
| D31 | A section reset can leave a bounded field below its reset value                              | packages/ui/src/components/PanelCells/panelCells.ts:136 (panelResets)          |     6 |     2 | medium   |
| D32 | An alias row can offer the target schema's reset instead of its own                          | packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)          |     6 |     5 | medium   |
| D33 | A custom renderer can leave selection pointing to an empty row                               | packages/ui/src/components/PanelCells/selection.tsx:168 (panelMarkedPaths)     |     6 |     5 | medium   |
| D34 | A surviving paired field loses focus when its first neighbor reappears                       | packages/ui/src/components/PanelCells/objectFieldRows.tsx:51 (pairedRows)      |     6 |     4 | medium   |
| D35 | Array element reads disappear inside a list write's bounds                                   | packages/ui/src/components/PanelCells/nodeBounds.ts:19 (recordAfter)           |     6 |     2 | medium   |
| D36 | A wholly hidden tab with a section reset draws two hidden badges                             | packages/ui/src/components/PanelCells/panelSections.tsx:197 (rowsSection)      |     7 |     2 | low      |
| D37 | Section reset changes leaves whose custom renderer omitted them                              | packages/ui/src/components/PanelCells/panelSections.tsx:211 (sectionReset)     |     9 |     1 | medium   |
| D38 | Switching the requested field within the same pair does not reopen its tab                   | packages/ui/src/components/PanelCells/panelSections.tsx:255 (placed)           |     9 |     2 | medium   |
| D39 | An alias's shorter own prefix can mask its more specific target path                         | packages/ui/src/components/PanelCells/selection.tsx:45 (panelShownPath)        |     9 |     1 | low      |
| D40 | A resettable bar gives its reset button the same React key as a field named reset            | packages/ui/src/components/PanelCells/panelSections.tsx:61 (barSection)        |     9 |     1 | low      |
| D41 | Editing a field can rewrite a sibling lifted from a stored scalar                            | packages/ui/src/components/PanelCells/nodeBounds.ts:84 (objectAt)              |    10 |     1 | medium   |
| D42 | A disabled paired row can disable an object field that its condition leaves enabled          | packages/ui/src/components/PanelCells/panelSections.tsx:117 (labeledRow)       |    10 |     1 | medium   |
