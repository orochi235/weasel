# prefs.edit.assets: saturation

Repeated blind reviews of the area `prefs.edit.assets` (16 files, 1430 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.2%). The next defect should cost about $0.24. `skulkr scour report prefs.edit.assets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.44 |    $0.03 |     3.0 |
|   3 | codex  |       16 |   5 |       19 |   7 |  12 |       20.4 |    1.4 |     8.3% | $0.42 |    $0.05 |     3.1 |
|   4 | codex  |       17 |   3 |       22 |   5 |   8 |       23.2 |    1.2 |     5.0% | $0.50 |    $0.06 |     3.4 |
|   5 | codex  |       13 |   3 |       25 |   7 |   7 |       27.8 |    2.8 |     7.7% | $0.34 |    $0.07 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       25 |       27.9 |    2.9 |     8.2% |       – |
| all sources | Chao2     |         6 |       25 |        5.0 |    2.9 |     8.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | The condition diagram draws an outgoing edge from the negation of an always-true condition when the inner condition draws a box. | packages/prefs/src/edit/conditionFlow.ts:98                            |     1 |     2 | medium   |
| D2  | Distinct action namespaces collapse into one catalog group                                                                       | packages/prefs/src/edit/actionCatalog.ts:34 (fileUnder)                |     2 |     4 | medium   |
| D3  | Removing a bare action row disagrees with the dead-action check                                                                  | packages/prefs/src/edit/actionCatalog.ts:101 (dissolve)                |     2 |     2 | medium   |
| D4  | Layouts resolve pointers into non-dialog assets                                                                                  | packages/prefs/src/edit/assetSet.ts:102 (overOf)                       |     2 |     4 | medium   |
| D5  | Bundle export drops changes that only reorder members                                                                            | packages/prefs/src/edit/bundleExport.ts:87 (bundleChanges)             |     2 |     4 | medium   |
| D6  | An atom dependency disappears from the load preview after its last direct row is removed                                         | packages/prefs/src/edit/bundleChecks.ts:26 (holdersOf)                 |     2 |     2 | medium   |
| D7  | Renaming a bundle to a numbered form of its original key silently keeps the old id                                               | packages/prefs/src/edit/bundleTree.ts:43 (bundleIdOf)                  |     2 |     4 | medium   |
| D8  | Two bundles can acquire the same id across packages                                                                              | packages/prefs/src/edit/bundleTree.ts:156 (readBundles)                |     2 |     4 | medium   |
| D9  | Aggregating an empty selection throws                                                                                            | packages/prefs/src/edit/attrAggregate.ts:106 (aggregateAttributes)     |     2 |     4 | low      |
| D10 | A dangling bundle link resolves to an unrelated bundle with the same last key                                                    | packages/prefs/src/edit/bundleTree.ts:145 (memberOf)                   |     2 |     3 | medium   |
| D11 | Moving a bundle out of its package silently exports its removal                                                                  | packages/prefs/src/edit/assetSetEdit.ts:77 (moveInAsset)               |     2 |     2 | medium   |
| D12 | A source refresh can erase a saved asset's redo history                                                                          | packages/prefs/src/edit/assetSetCodec.ts:89 (assetSetCodec.openDraft)  |     2 |     3 | medium   |
| D13 | Fold storage keys can collide across editors                                                                                     | packages/prefs/src/edit/assetScope.ts:20 (scopedKey)                   |     2 |     2 | low      |
| D14 | Cycle diagnostics skip the atom inclusion that closes a loop                                                                     | packages/prefs/src/edit/bundleChecks.ts:87 (bundleProblems)            |     2 |     4 | medium   |
| D15 | An atom row hides duplicate registrations made by its nested presets.                                                            | packages/prefs/src/edit/bundleChecks.ts:111 (bundleProblems)           |     3 |     2 | medium   |
| D16 | Reusing a renamed bundle's old ID makes export misidentify the original bundle.                                                  | packages/prefs/src/edit/bundleExport.ts:56 (bundleChanges)             |     3 |     2 | medium   |
| D17 | Renaming a bundle breaks preview paths that reach it through an atom.                                                            | packages/prefs/src/edit/bundleChecks.ts:26 (holdersOf)                 |     3 |     3 | medium   |
| D18 | The condition diagram can omit an unconditional passing branch from a negated condition.                                         | packages/prefs/src/edit/conditionFlow.ts:95 (prefConditionFlow)        |     3 |     3 | medium   |
| D19 | A draft merge can discard changes to the order of JSON keys containing NUL.                                                      | packages/prefs/src/edit/carry.ts:13 (carriedKeys)                      |     3 |     1 | low      |
| D20 | Attribute aggregation misses values in dotted object fields.                                                                     | packages/prefs/src/edit/attrAggregate.ts:24 (splitObject)              |     4 |     1 | medium   |
| D21 | Editing one field of a scalar-backed object discards its other values.                                                           | packages/prefs/src/edit/attrAggregate.ts:62 (setObjectField)           |     4 |     1 | medium   |
| D22 | Carry moves a newly inserted row when upstream adds the same key elsewhere.                                                      | packages/prefs/src/edit/carry.ts:19 (carriedKeys)                      |     4 |     1 | low      |
| D23 | When a carried asset becomes clean, its edits are discarded while stale undo steps for other assets remain.                      | packages/prefs/src/edit/assetSetCodec.ts:103 (assetSetCodec.openDraft) |     5 |     1 | medium   |
| D24 | Changing both a bundle's key and label can make export treat the rename as a deletion and creation.                              | packages/prefs/src/edit/bundleExport.ts:52 (bundleChanges)             |     5 |     1 | medium   |
| D25 | The Bundles tree accepts action and tool drops that are omitted from export.                                                     | packages/prefs/src/edit/bundleTree.ts:151 (readBundles)                |     5 |     1 | medium   |
