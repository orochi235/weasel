# prefs.edit.assets: saturation

Repeated blind reviews of the area `prefs.edit.assets` (18 files, 1430 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report prefs.edit.assets` rewrites this file from the ledger.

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
|   6 | codex  |       10 |  10 |       35 |  17 |   7 |       52.2 |   17.2 |    20.6% | $0.46 |    $0.06 |     2.2 |
|   7 | codex  |        8 |   4 |       39 |  17 |  11 |       50.3 |   11.3 |    17.7% | $0.50 |    $0.07 |     2.2 |
|   8 | codex  |        9 |   3 |       42 |  18 |   9 |       57.8 |   15.8 |    17.9% | $0.50 |    $0.08 |     2.3 |
|   9 | codex  |       10 |   2 |       44 |  16 |  12 |       53.5 |    9.5 |    13.7% | $0.55 |    $0.08 |     2.8 |
|  10 | codex  |        6 |   1 |       45 |  17 |  11 |       56.8 |   11.8 |    14.3% | $0.42 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       30.0 |   10.0 |    19.4% |       – |
| all sources | Chao2     |        11 |       45 |       10.0 |   11.9 |    14.5% |       – |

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
| D26 | Filing actions merges distinct namespaces that share a title into one catalog group                                              | packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)                |     6 |     5 | medium   |
| D27 | A rejected bundle move reports a destination that was never written                                                              | packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)               |     6 |     5 | medium   |
| D28 | A source deletion during carry can erase a draft row the user explicitly reordered                                               | packages/prefs/src/edit/carry.ts:19 (carriedKeys)                      |     6 |     2 | medium   |
| D29 | Bundle changes leave out the position of a newly inserted member                                                                 | packages/prefs/src/edit/bundleExport.ts:118 (reorders)                 |     6 |     1 | medium   |
| D30 | Replacing a preset ID can hide the renamed preset's package from export                                                          | packages/prefs/src/edit/bundleExport.ts:125 (touched)                  |     6 |     4 | medium   |
| D31 | A copied bundle can keep the original bundle's ID                                                                                | packages/prefs/src/edit/bundleTree.ts:43 (bundleIdOf)                  |     6 |     1 | medium   |
| D32 | Flow diagrams draw unreachable tests as detached boxes                                                                           | packages/prefs/src/edit/conditionFlow.ts:115 (prefConditionFlow)       |     6 |     1 | low      |
| D33 | Equivalent empty branches produce duplicate flow edges                                                                           | packages/prefs/src/edit/conditionFlow.ts:124 (prefConditionFlow)       |     6 |     1 | low      |
| D34 | Editing a field inside a nested object discards fields lifted from its scalar                                                    | packages/prefs/src/edit/attrAggregate.ts:74 (setObjectField)           |     6 |     3 | medium   |
| D35 | A colon in a plain action ID makes an unrelated action appear live                                                               | packages/prefs/src/edit/actionLeaves.ts:31 (liveActionsFor)            |     6 |     4 | medium   |
| D36 | Renaming a bundle can take an existing atom's ID, which changes what existing atom rows load                                     | packages/prefs/src/edit/bundleEdit.ts:17 (freeBundleKey)               |     7 |     4 | medium   |
| D37 | Clearing a nested object field that is not set deletes its scalar parent value                                                   | packages/prefs/src/edit/attrAggregate.ts:47 (withObjectField)          |     7 |     1 | medium   |
| D38 | The bundle shape check accepts a bundle that the link editor will not recognize                                                  | packages/prefs/src/edit/bundleShape.ts:11 (bundleFitsAt)               |     7 |     2 | low      |
| D39 | A draft can reopen at the baseline after its last redo step was discarded                                                        | packages/prefs/src/edit/assetSetCodec.ts:131 (assetSetCodec.openDraft) |     7 |     1 | low      |
| D40 | Export drops membership changes made to a second copy of a member inside a bundle                                                | packages/prefs/src/edit/bundleExport.ts:83 (bundleChanges)             |     8 |     2 | medium   |
| D41 | A negated condition's flow loses the route that skips an optional test                                                           | packages/prefs/src/edit/conditionFlow.ts:99 (prefConditionFlow)        |     8 |     1 | medium   |
| D42 | After a bundle is copied, its cycle warnings can be attributed to the wrong row                                                  | packages/prefs/src/edit/bundleChecks.ts:40 (holdersOf)                 |     8 |     2 | medium   |
| D43 | The Bundles shape check accepts setting leaves that export then silently ignores                                                 | packages/prefs/src/edit/bundleShape.ts:13 (bundleFitsAt)               |     9 |     1 | low      |
| D44 | A negated group's flow diagram shows an unreachable test as an alternative route                                                 | packages/prefs/src/edit/conditionFlow.ts:99 (prefConditionFlow)        |     9 |     1 | medium   |
| D45 | When a removed bundle's ID is reused by a new bundle, export hides the replacement bundle's memberships                          | packages/prefs/src/edit/bundleExport.ts:89 (bundleChanges)             |    10 |     1 | medium   |
