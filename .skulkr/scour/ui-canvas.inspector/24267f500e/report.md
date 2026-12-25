# ui-canvas.inspector: saturation

Repeated blind reviews of the area `ui-canvas.inspector` (18 files, 1065 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report ui-canvas.inspector` rewrites this file from the ledger.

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
|   6 | codex  |        5 |   5 |       23 |  12 |   5 |       35.0 |   12.0 |    23.9% | $0.39 |    $0.08 |     1.8 |
|   7 | codex  |        5 |   2 |       25 |  11 |   8 |       31.5 |    6.5 |    18.4% | $0.40 |    $0.09 |     1.7 |
|   8 | codex  |        5 |   3 |       28 |  14 |   6 |       42.3 |   14.3 |    23.5% | $0.37 |    $0.09 |     1.5 |
|   9 | codex  |        4 |   2 |       30 |  15 |   7 |       44.3 |   14.3 |    23.6% | $0.35 |    $0.10 |     1.2 |
|  10 | codex  |        5 |   0 |       30 |  14 |   6 |       44.7 |   14.7 |    20.6% | $0.36 |    $0.11 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       20.4 |    8.4 |    27.2% |       – |
| all sources | Chao2     |        11 |       30 |       10.0 |   14.8 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                                                                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Editing nested data throws when the node has no data object yet                                                              | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)                                                                                                 |     2 |     4 | medium   |
| D2  | An unrelated edit prevents a canceled live edit from being restored                                                          | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites)                                                                                               |     2 |     4 | medium   |
| D3  | A slider gesture can commit to a different node after selection changes                                                      | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:165 (SelectionPanel)                                                                                      |     2 |     4 | medium   |
| D4  | Returning an unset slider to its starting position silently saves a value                                                    | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:161 (leafWrites)                                                                                               |     2 |     3 | medium   |
| D5  | Rows marked through a secondary paired field behave as unmarked on press                                                     | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:151 (SelectionPanel)                                                                                      |     2 |     3 | medium   |
| D6  | An earlier mark can override the last mark's scroll and tab target                                                           | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:150 (SelectionPanel)                                                                                      |     2 |     1 | low      |
| D7  | The dev warning caches retain every distinct schema error for the session                                                    | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:68 (warnPartial), packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:81 (warnUnwritable) |     2 |     1 | low      |
| D8  | A supported external selection can expose controls that throw on locked nodes                                                | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:137 (SelectionPanel)                                                                                      |     2 |     2 | medium   |
| D9  | The character schema's documented field coverage omits valid range styles                                                    | packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)                                                                                   |     2 |     2 | low      |
| D10 | The Sections story discards edits when its story renderer runs again.                                                        | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:187 (Sections render)                                                                             |     3 |     2 | low      |
| D11 | Draft bookkeeping retains deleted nodes in a long-lived panel.                                                               | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:165 (leafWrites draft)                                                                                         |     3 |     3 | medium   |
| D12 | Closing the inspector leaves a live typed preview in the document.                                                           | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:130 (SelectionPanel)                                                                                      |     3 |     1 | medium   |
| D13 | The SelectedRows story cannot toggle off its initially marked Position row.                                                  | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:157 (SelectedRowsStory)                                                                           |     3 |     1 | low      |
| D14 | Clip and units edits bypass the property entry's settle hook.                                                                | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:48 (writeLeaf)                                                                                                 |     4 |     2 | low      |
| D15 | Section reset can leave a dependent property above its default depending on row order.                                       | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:152 (leafWrites.reset)                                                                                         |     4 |     1 | medium   |
| D16 | Locking a node during a draft can make cancellation throw and leave the preview in the scene.                                | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:138 (leafWrites.restore)                                                                                       |     4 |     1 | medium   |
| D17 | The character schema documents controls it does not provide.                                                                 | packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)                                                                                   |     4 |     1 | low      |
| D18 | The whole-kit icon description omits package icon tables that callers still need to register.                                | packages/ui-canvas/src/kitIcons.ts:8 (kitIcons)                                                                                                                                         |     4 |     2 | low      |
| D19 | Canceling overlapping drafts restores the wrong baseline, leaving a canceled edit in the scene                               | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:94 (leafWrites)                                                                                                |     6 |     3 | medium   |
| D20 | Paint kind history is keyed by node ID only, so it carries over to another document whose selected nodes share those IDs     | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:155 (SelectionPanel)                                                                                      |     6 |     1 | medium   |
| D21 | After an unrelated edit under the same root, cancel and undo can keep an uncommitted value instead of restoring the original | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)                                                                                                   |     6 |     5 | medium   |
| D22 | When every draft target is deleted, the draft's final commit is applied to the new selection instead                         | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:98 (leafWrites)                                                                                                |     6 |     4 | medium   |
| D23 | Locked values keep the reset action offered even after a reset has succeeded                                                 | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:154 (SelectionPanel)                                                                                      |     6 |     1 | low      |
| D24 | Making the editing session read-only during a draft makes rollback throw                                                     | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:68 (restore)                                                                                                   |     7 |     1 | medium   |
| D25 | Pending typed text can commit to a node selected after the edit began                                                        | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:189 (SelectionPanel)                                                                                      |     7 |     1 | medium   |
| D26 | Hiding a live text row leaves its uncommitted draft applied in the scene                                                     | packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:145 (SelectionPanel)                                                                                      |     8 |     3 | medium   |
| D27 | The Scale field accepts edits that have no effect on a text range that has a size set                                        | packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:112 (CHARACTER_OPTIONS)                                                                                 |     8 |     1 | medium   |
| D28 | Editing a declared field can run the destination kind's settle callback instead of the right one                             | packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:56 (writeLeaf)                                                                                                 |     8 |     1 | low      |
| D29 | Clearing a live edit on a mixed string field can leave a change on blur that the draft does not track                        | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:104 (draft)                                                                                                    |     9 |     2 | medium   |
| D30 | A canceled draft's leftover bookkeeping can apply to a later node that reuses the same ID                                    | packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:34 (prune)                                                                                                     |     9 |     1 | low      |
