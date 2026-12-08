# ui-canvas.inspector: saturation

Repeated blind reviews of the area `ui-canvas.inspector` (17 files, 1065 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.3%). The next defect should cost about $0.19. `skulkr scour report ui-canvas.inspector` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        9 |   9 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.33 |    $0.04 |     2.2 |
|   3 | codex  |        8 |   4 |       13 |   9 |   4 |       19.8 |    6.8 |    36.7% | $0.29 |    $0.05 |     2.0 |
|   4 | codex  |       10 |   5 |       18 |  12 |   2 |       45.0 |   27.0 |    38.6% | $0.45 |    $0.06 |     3.0 |
|   5 | codex  |       10 |   0 |       18 |   7 |   5 |       21.9 |    3.9 |    13.6% | $0.38 |    $0.08 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       18 |       22.1 |    4.1 |    14.3% |       – |
| all sources | Chao2     |         6 |       18 |        5.0 |    4.1 |    14.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                                                                                                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Editing nested data throws when the node has no data object yet                               | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)                                                                                                 |     2 |     4 | medium   |
| D2  | An unrelated edit prevents a canceled live edit from being restored                           | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites)                                                                                               |     2 |     4 | medium   |
| D3  | A slider gesture can commit to a different node after selection changes                       | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:165 (SelectionPanel)                                                                                      |     2 |     4 | medium   |
| D4  | Returning an unset slider to its starting position silently saves a value                     | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:161 (leafWrites)                                                                                               |     2 |     3 | medium   |
| D5  | Rows marked through a secondary paired field behave as unmarked on press                      | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:151 (SelectionPanel)                                                                                      |     2 |     3 | medium   |
| D6  | An earlier mark can override the last mark's scroll and tab target                            | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:150 (SelectionPanel)                                                                                      |     2 |     1 | low      |
| D7  | The dev warning caches retain every distinct schema error for the session                     | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:68 (warnPartial), packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:81 (warnUnwritable) |     2 |     1 | low      |
| D8  | A supported external selection can expose controls that throw on locked nodes                 | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:137 (SelectionPanel)                                                                                      |     2 |     2 | medium   |
| D9  | The character schema's documented field coverage omits valid range styles                     | packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)                                                                                   |     2 |     2 | low      |
| D10 | The Sections story discards edits when its story renderer runs again.                         | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:187 (Sections render)                                                                             |     3 |     2 | low      |
| D11 | Draft bookkeeping retains deleted nodes in a long-lived panel.                                | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:165 (leafWrites draft)                                                                                         |     3 |     3 | medium   |
| D12 | Closing the inspector leaves a live typed preview in the document.                            | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:130 (SelectionPanel)                                                                                      |     3 |     1 | medium   |
| D13 | The SelectedRows story cannot toggle off its initially marked Position row.                   | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:157 (SelectedRowsStory)                                                                           |     3 |     1 | low      |
| D14 | Clip and units edits bypass the property entry's settle hook.                                 | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:48 (writeLeaf)                                                                                                 |     4 |     2 | low      |
| D15 | Section reset can leave a dependent property above its default depending on row order.        | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:152 (leafWrites.reset)                                                                                         |     4 |     1 | medium   |
| D16 | Locking a node during a draft can make cancellation throw and leave the preview in the scene. | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:138 (leafWrites.restore)                                                                                       |     4 |     1 | medium   |
| D17 | The character schema documents controls it does not provide.                                  | packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)                                                                                   |     4 |     1 | low      |
| D18 | The whole-kit icon description omits package icon tables that callers still need to register. | packages/ui-canvas/src/kitIcons.ts:8 (kitIcons)                                                                                                                                         |     4 |     2 | low      |
