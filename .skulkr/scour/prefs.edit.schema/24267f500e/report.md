# prefs.edit.schema: saturation

Repeated blind reviews of the area `prefs.edit.schema` (15 files, 1400 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report prefs.edit.schema` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  14 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.34 |    $0.02 |     2.9 |
|   3 | codex  |       16 |   5 |       20 |   9 |  11 |       22.5 |    2.5 |    13.1% | $0.39 |    $0.04 |     3.3 |
|   4 | codex  |       16 |   5 |       25 |  13 |   3 |       46.1 |   21.1 |    24.5% | $0.33 |    $0.04 |     2.8 |
|   5 | codex  |       16 |   2 |       27 |  11 |   5 |       36.7 |    9.7 |    14.5% | $0.28 |    $0.05 |     2.6 |
|   6 | codex  |       11 |  10 |       37 |  20 |   6 |       64.8 |   27.8 |    24.5% | $0.62 |    $0.05 |     3.3 |
|   7 | codex  |       12 |   6 |       43 |  20 |  12 |       57.3 |   14.3 |    19.6% | $0.66 |    $0.06 |     3.3 |
|   8 | codex  |       12 |   3 |       46 |  22 |   6 |       81.3 |   35.3 |    21.0% | $0.72 |    $0.07 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       46 |       81.9 |   35.9 |    21.2% |       – |
| all sources | Chao2     |         9 |       46 |        8.0 |   35.9 |    21.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                                                                              | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Duplicating a settings group can leave its copied controls responding to a switch in the original group. | packages/prefs/src/edit/schemaCopy.ts:105                                                                          |     1 |     1 | low      |
| D2  | Adding a populated section can introduce duplicate value paths                                           | packages/prefs/src/edit/schemaEdit.ts:23 (addNode)                                                                 |     2 |     4 | medium   |
| D3  | Copying a section can assign the same key to its new heading and a copied leaf                           | packages/prefs/src/edit/schemaCopy.ts:104 (copyNodes)                                                              |     2 |     4 | medium   |
| D4  | Moving or copying a populated section can silently overwrite one of its members                          | packages/prefs/src/edit/schemaEdit.ts:156 (shiftNodes)                                                             |     2 |     5 | medium   |
| D5  | A pending lone-schema submission fails to reconcile after a catalog is introduced                        | packages/prefs/src/edit/oneAsset.ts:59 (oneAssetCodec)                                                             |     2 |     3 | medium   |
| D6  | The schema editor accepts the reserved preferences version key                                           | packages/prefs/src/edit/schemaKeys.ts:77 (keyProblem)                                                              |     2 |     1 | medium   |
| D7  | Renaming a leaf can miss a collision when another key uses the same leaf object                          | packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)                                                              |     2 |     4 | medium   |
| D8  | Export omits a required default from clearable enum literals                                             | packages/prefs/src/edit/schemaExport.ts:90 (printNode)                                                             |     2 |     3 | high     |
| D9  | Name matching can claim a move already assigned to another node by its origin                            | packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)                                                            |     2 |     4 | medium   |
| D10 | Moving or copying an object field into a preferences group can produce an unreadable schema              | packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)                                                             |     2 |     4 | medium   |
| D11 | A slash in an authored schema key makes two different rows share one editor address                      | packages/prefs/src/edit/schemaTree.ts:113 (joinPath)                                                               |     2 |     1 | low      |
| D12 | Deleting or renaming a valueless row can break references to a separate dotted value                     | packages/prefs/src/edit/valuePaths.ts:28 (valuePathsAt)                                                            |     2 |     4 | medium   |
| D13 | Moving an enum leaves preferences scoped to it pointing at its old key                                   | packages/prefs/src/edit/valuePaths.ts:108 (rebasedLeaf)                                                            |     2 |     2 | medium   |
| D14 | Draft migration renames ordinary user data stored under a unit key                                       | packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)                                                              |     2 |     4 | medium   |
| D15 | Removing the catalog hides a draft that still contains schema edits                                      | packages/prefs/src/edit/oneAsset.ts:47 (oneAssetCodec)                                                             |     2 |     2 | medium   |
| D16 | Exported alias literals omit a required default.                                                         | packages/prefs/src/edit/schemaExport.ts:90 (printNode)                                                             |     3 |     2 | high     |
| D17 | Accepting a schema submission restores an older action catalog.                                          | packages/prefs/src/edit/oneAsset.ts:58 (oneAssetCodec)                                                             |     3 |     3 | medium   |
| D18 | Renaming an entry field leaves conditions that read a specific entry pointing to the old field.          | packages/prefs/src/edit/valuePaths.ts:102 (rebased)                                                                |     3 |     1 | medium   |
| D19 | The automatic key generator drops accented letters.                                                      | packages/prefs/src/edit/schemaKeys.ts:19 (keyFromName)                                                             |     3 |     1 | low      |
| D20 | Reordering keys that contain commas can go unreported in the change list.                                | packages/prefs/src/edit/schemaExport.ts:215 (diffSchemas)                                                          |     3 |     1 | low      |
| D21 | Moving two list fields together can retarget an item-relative condition to an unrelated field.           | packages/prefs/src/edit/valuePaths.ts:134 (rebaseValuePaths)                                                       |     4 |     2 | medium   |
| D22 | Export turns bigint defaults into empty objects.                                                         | packages/prefs/src/edit/schemaExport.ts:45 (printValue)                                                            |     4 |     1 | low      |
| D23 | Export drops the sign of negative zero.                                                                  | packages/prefs/src/edit/schemaExport.ts:49 (printValue)                                                            |     4 |     2 | low      |
| D24 | Accepting a submission can strip callbacks from a setting moved after submission.                        | packages/prefs/src/edit/sent.ts:37 (afterTaken)                                                                    |     4 |     3 | medium   |
| D25 | Renaming a setting leaves conditions inside named object types pointing at its old path.                 | packages/prefs/src/edit/valuePaths.ts:90 (mapNodes)                                                                |     4 |     1 | medium   |
| D26 | Moving a section out of an object can create a section-name conflict in the property panel.              | packages/prefs/src/edit/schemaKeys.ts:65 (claimLeafKeys)                                                           |     5 |     1 | medium   |
| D27 | Export drops trailing holes from sparse arrays.                                                          | packages/prefs/src/edit/schemaExport.ts:52 (printValue)                                                            |     5 |     1 | low      |
| D28 | A moved branch's pairing overrides an explicitly tracked move of one of its children                     | packages/prefs/src/edit/schemaExport.ts:210 (pairNodes)                                                            |     6 |     3 | medium   |
| D29 | Cyclic schema metadata sends export and draft packing into unbounded recursion and crashes               | packages/prefs/src/edit/schemaExport.ts:22 (containsCode)                                                          |     6 |     2 | medium   |
| D30 | Export and draft comparison treat distinct symbol-valued metadata as equal                               | packages/prefs/src/edit/schemaExport.ts:22 (containsCode), packages/prefs/src/edit/schemaExport.ts:70 (printValue) |     6 |     1 | low      |
| D31 | A legacy multi-asset submission is accepted without migrating its schema                                 | packages/prefs/src/edit/oneAsset.ts:68 (oneAssetCodec.afterTaken), packages/prefs/src/edit/sent.ts:22 (openSent)   |     6 |     3 | medium   |
| D32 | Alias creation can produce a key that manual insertion would reject                                      | packages/prefs/src/edit/schemaCopy.ts:59 (aliasNodes)                                                              |     6 |     1 | low      |
| D33 | After a pref is copied, the change list reports the original as the new row                              | packages/prefs/src/edit/schemaExport.ts:195 (pairNodes), packages/prefs/src/edit/schemaCopy.ts:104 (copyNodes)     |     6 |     3 | medium   |
| D34 | Properties explicitly set to undefined are dropped from exported literal attributes                      | packages/prefs/src/edit/schemaExport.ts:39 (printInline), packages/prefs/src/edit/schemaExport.ts:70 (printValue)  |     6 |     3 | low      |
| D35 | Submitting a schema with a BigInt default throws during JSON serialization                               | packages/prefs/src/edit/sent.ts:8 (json)                                                                           |     6 |     3 | medium   |
| D36 | Renaming a field target leaves the field selector's auto value pointing at the old key                   | packages/prefs/src/edit/valuePaths.ts:152 (rebasedScopes), packages/prefs/src/edit/valuePaths.ts:165 (rebasedLeaf) |     6 |     1 | medium   |
| D37 | Whether a dotted key passes validation depends on whether a valueless row was inserted first             | packages/prefs/src/edit/schemaKeys.ts:118 (keyProblem), packages/prefs/src/edit/schemaEdit.ts:24 (addNode)         |     6 |     3 | low      |
| D38 | Exported registered type references can be invalid TypeScript                                            | packages/prefs/src/edit/schemaExport.ts:99 (printNode)                                                             |     7 |     1 | low      |
| D39 | Taking a submission strips callbacks from a leaf renamed both before and after submission                | packages/prefs/src/edit/sent.ts:38 (afterTaken)                                                                    |     7 |     1 | medium   |
| D40 | A moved section's own condition is rebased to read a different field                                     | packages/prefs/src/edit/valuePaths.ts:218 (rebaseValuePaths)                                                       |     7 |     1 | medium   |
| D41 | Moving an aliased setting into an object leaves its alias unusable                                       | packages/prefs/src/edit/schemaEdit.ts:125 (moveNodes)                                                              |     7 |     1 | medium   |
| D42 | Swap mapping leaves saved history branches in the input value type                                       | packages/prefs/src/edit/swaps.ts:10 (mapSwaps)                                                                     |     7 |     1 | low      |
| D43 | Moving an integer-keyed row after a string-keyed row cannot change its order                             | packages/prefs/src/edit/schemaTree.ts:177 (insertAt)                                                               |     7 |     1 | low      |
| D44 | keyFromName yields no key for names written in non-Latin scripts                                         | packages/prefs/src/edit/schemaKeys.ts:26 (keyFromName)                                                             |     8 |     1 | low      |
| D45 | A catalog that appears after mount is left out of the saved draft                                        | packages/prefs/src/edit/oneAsset.ts:62 (oneAssetCodec.saveDraft)                                                   |     8 |     1 | medium   |
| D46 | Moving an imported section with numeric keys can swap its value-path references                          | packages/prefs/src/edit/valuePaths.ts:70 (valueMoves)                                                              |     8 |     1 | low      |
