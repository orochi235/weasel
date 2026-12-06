# prefs.edit.schema: saturation

Repeated blind reviews of the area `prefs.edit.schema` (15 files, 1400 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.0%). The next defect should cost about $0.11. `skulkr scour report prefs.edit.schema` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       27 |       37.1 |   10.1 |    15.0% |       – |
| all sources | Chao2     |         6 |       27 |        5.0 |   10.1 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Duplicating a settings group can leave its copied controls responding to a switch in the original group. | packages/prefs/src/edit/schemaCopy.ts:105                    |     1 |     1 | low      |
| D2  | Adding a populated section can introduce duplicate value paths                                           | packages/prefs/src/edit/schemaEdit.ts:23 (addNode)           |     2 |     4 | medium   |
| D3  | Copying a section can assign the same key to its new heading and a copied leaf                           | packages/prefs/src/edit/schemaCopy.ts:104 (copyNodes)        |     2 |     4 | medium   |
| D4  | Moving or copying a populated section can silently overwrite one of its members                          | packages/prefs/src/edit/schemaEdit.ts:156 (shiftNodes)       |     2 |     4 | medium   |
| D5  | A pending lone-schema submission fails to reconcile after a catalog is introduced                        | packages/prefs/src/edit/oneAsset.ts:59 (oneAssetCodec)       |     2 |     3 | medium   |
| D6  | The schema editor accepts the reserved preferences version key                                           | packages/prefs/src/edit/schemaKeys.ts:77 (keyProblem)        |     2 |     1 | medium   |
| D7  | Renaming a leaf can miss a collision when another key uses the same leaf object                          | packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)        |     2 |     4 | medium   |
| D8  | Export omits a required default from clearable enum literals                                             | packages/prefs/src/edit/schemaExport.ts:90 (printNode)       |     2 |     3 | high     |
| D9  | Name matching can claim a move already assigned to another node by its origin                            | packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)      |     2 |     4 | medium   |
| D10 | Moving or copying an object field into a preferences group can produce an unreadable schema              | packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)       |     2 |     4 | medium   |
| D11 | A slash in an authored schema key makes two different rows share one editor address                      | packages/prefs/src/edit/schemaTree.ts:113 (joinPath)         |     2 |     1 | low      |
| D12 | Deleting or renaming a valueless row can break references to a separate dotted value                     | packages/prefs/src/edit/valuePaths.ts:28 (valuePathsAt)      |     2 |     4 | medium   |
| D13 | Moving an enum leaves preferences scoped to it pointing at its old key                                   | packages/prefs/src/edit/valuePaths.ts:108 (rebasedLeaf)      |     2 |     2 | medium   |
| D14 | Draft migration renames ordinary user data stored under a unit key                                       | packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)        |     2 |     4 | medium   |
| D15 | Removing the catalog hides a draft that still contains schema edits                                      | packages/prefs/src/edit/oneAsset.ts:47 (oneAssetCodec)       |     2 |     2 | medium   |
| D16 | Exported alias literals omit a required default.                                                         | packages/prefs/src/edit/schemaExport.ts:90 (printNode)       |     3 |     2 | high     |
| D17 | Accepting a schema submission restores an older action catalog.                                          | packages/prefs/src/edit/oneAsset.ts:58 (oneAssetCodec)       |     3 |     3 | medium   |
| D18 | Renaming an entry field leaves conditions that read a specific entry pointing to the old field.          | packages/prefs/src/edit/valuePaths.ts:102 (rebased)          |     3 |     1 | medium   |
| D19 | The automatic key generator drops accented letters.                                                      | packages/prefs/src/edit/schemaKeys.ts:19 (keyFromName)       |     3 |     1 | low      |
| D20 | Reordering keys that contain commas can go unreported in the change list.                                | packages/prefs/src/edit/schemaExport.ts:215 (diffSchemas)    |     3 |     1 | low      |
| D21 | Moving two list fields together can retarget an item-relative condition to an unrelated field.           | packages/prefs/src/edit/valuePaths.ts:134 (rebaseValuePaths) |     4 |     2 | medium   |
| D22 | Export turns bigint defaults into empty objects.                                                         | packages/prefs/src/edit/schemaExport.ts:45 (printValue)      |     4 |     1 | low      |
| D23 | Export drops the sign of negative zero.                                                                  | packages/prefs/src/edit/schemaExport.ts:49 (printValue)      |     4 |     2 | low      |
| D24 | Accepting a submission can strip callbacks from a setting moved after submission.                        | packages/prefs/src/edit/sent.ts:37 (afterTaken)              |     4 |     1 | medium   |
| D25 | Renaming a setting leaves conditions inside named object types pointing at its old path.                 | packages/prefs/src/edit/valuePaths.ts:90 (mapNodes)          |     4 |     1 | medium   |
| D26 | Moving a section out of an object can create a section-name conflict in the property panel.              | packages/prefs/src/edit/schemaKeys.ts:65 (claimLeafKeys)     |     5 |     1 | medium   |
| D27 | Export drops trailing holes from sparse arrays.                                                          | packages/prefs/src/edit/schemaExport.ts:52 (printValue)      |     5 |     1 | low      |
