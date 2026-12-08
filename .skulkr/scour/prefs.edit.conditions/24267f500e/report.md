# prefs.edit.conditions: saturation

Repeated blind reviews of the area `prefs.edit.conditions` (13 files, 1411 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D4 has been found 7 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report prefs.edit.conditions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.3 |
|   2 | codex  |       13 |  13 |       14 |  14 |   0 |       59.5 |   45.5 |    86.7% | $0.78 |    $0.07 |     3.2 |
|   3 | codex  |       13 |   5 |       19 |  11 |   8 |       24.0 |    5.0 |    23.6% | $0.70 |    $0.09 |     7.2 |
|   4 | codex  |       12 |   4 |       23 |  12 |   6 |       32.0 |    9.0 |    23.1% | $0.54 |    $0.10 |     2.4 |
|   5 | codex  |       14 |   3 |       26 |  10 |  10 |       30.0 |    4.0 |    12.6% | $0.61 |    $0.11 |     3.0 |
|   6 | codex  |       12 |   4 |       30 |  12 |   9 |       36.7 |    6.7 |    14.2% | $0.71 |    $0.12 |     3.3 |
|   7 | codex  |       14 |   5 |       35 |  15 |   8 |       47.1 |   12.1 |    16.1% | $0.74 |    $0.12 |     3.6 |
|   8 | codex  |       11 |   1 |       36 |  14 |   8 |       46.7 |   10.7 |    13.4% | $0.69 |    $0.14 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       36 |       46.9 |   10.9 |    13.5% |       – |
| all sources | Chao2     |         9 |       36 |        8.0 |   10.9 |    13.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Draft packing turns an attribute holding any function into a reference to the original, so edits to its serializable fields are lost on reopen | packages/prefs/src/edit/draft.ts:107                                                          |     1 |     3 | medium   |
| D2  | Adding a second bound makes a strict numeric condition impossible                                                                              | packages/prefs/src/edit/conditionRows.ts:133 (withBound)                                      |     2 |     6 | medium   |
| D3  | Clearing an enum membership list writes an invalid condition                                                                                   | packages/prefs/src/edit/conditionRows.ts:118 (withValue)                                      |     2 |     1 | medium   |
| D4  | Typed object fields can contain condition errors that are never reported                                                                       | packages/prefs/src/edit/conditionMarks.ts:48 (rowless)                                        |     2 |     7 | medium   |
| D5  | The condition picker omits a union's discriminator                                                                                             | packages/prefs/src/edit/conditionLeaves.ts:47 (add)                                           |     2 |     2 | medium   |
| D6  | Saving a registered list or map with object entries throws                                                                                     | packages/prefs/src/edit/draft.ts:140 (packNode)                                               |     2 |     4 | high     |
| D7  | Draft reload reads schema keys as serialization markers                                                                                        | packages/prefs/src/edit/draft.ts:139 (packNode)                                               |     2 |     7 | high     |
| D8  | Invalid saved history can prevent a valid draft from opening                                                                                   | packages/prefs/src/edit/draft.ts:261 (openDraft)                                              |     2 |     4 | medium   |
| D9  | A moved action can pick up another action's callback on draft reload                                                                           | packages/prefs/src/edit/draft.ts:89 (codeOrigins)                                             |     2 |     4 | medium   |
| D10 | Changing a color default cannot set its opacity                                                                                                | packages/prefs/src/edit/kindSchemas.ts:90 (valueAttr)                                         |     2 |     5 | medium   |
| D11 | A layout can gain settings inside an existing object                                                                                           | packages/prefs/src/edit/layoutEdit.ts:29 (settingsIn)                                         |     2 |     2 | medium   |
| D12 | Moving two layout settings backed by the same leaf object is rejected                                                                          | packages/prefs/src/edit/layoutEdit.ts:45 (gainsSetting)                                       |     2 |     1 | low      |
| D13 | Undo leaves dead expanded paths in the live fold state                                                                                         | packages/prefs/src/edit/folds.ts:29 (openAfterStep)                                           |     2 |     1 | low      |
| D14 | Reused leaf objects lose their separate baseline origins                                                                                       | packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)                                      |     2 |     5 | medium   |
| D15 | Changing the comparison of an empty enum membership condition writes a value the enum cannot hold                                              | packages/prefs/src/edit/conditionRows.ts:114 (withComparison)                                 |     3 |     3 | medium   |
| D16 | A valid pasted numeric condition can show a blank comparison picker                                                                            | packages/prefs/src/edit/conditionRows.ts:88 (clauseChoices)                                   |     3 |     3 | medium   |
| D17 | A layout cannot pick a group-relative reference to a setting in its dialog                                                                     | packages/prefs/src/edit/conditionLeaves.ts:67 (conditionLeaves)                               |     3 |     2 | low      |
| D18 | Layout validation rejects moving a setting when another setting takes its old path                                                             | packages/prefs/src/edit/layoutEdit.ts:45 (gainsSetting)                                       |     3 |     1 | low      |
| D19 | A number's Default and Auto value controls drop its endless setting                                                                            | packages/prefs/src/edit/kindSchemas.ts:85 (valueAttr)                                         |     3 |     2 | medium   |
| D20 | Turning on Clearable for an enum entry keeps its old default instead of resetting it                                                           | packages/prefs/src/edit/kindAttrTable.ts:68 (KIND_ATTRS)                                      |     4 |     3 | medium   |
| D21 | An optional custom flag attribute whose control defaults to on cannot be turned off                                                            | packages/prefs/src/edit/kindSchemas.ts:208 (normalizeAttr)                                    |     4 |     1 | medium   |
| D22 | Renaming a layout group changes which dialog setting its group-relative tests read                                                             | packages/prefs/src/edit/layoutEdit.ts:7 (renameLayoutKey)                                     |     4 |     2 | medium   |
| D23 | Item visibility marks hide invalid group-relative condition paths, so they are never reported                                                  | packages/prefs/src/edit/conditionMarks.ts:27 (conditionProblems)                              |     4 |     2 | low      |
| D24 | Unpacking draft undo snapshots can resolve a reference to an array property instead of a schema node                                           | packages/prefs/src/edit/draft.ts:219 (unpackSteps)                                            |     5 |     1 | low      |
| D25 | The condition picker leaves out the declared fields of a union's variants                                                                      | packages/prefs/src/edit/conditionLeaves.ts:47 (conditionLeaves)                               |     5 |     1 | medium   |
| D26 | Moving settings that share a name can swap their baseline origins                                                                              | packages/prefs/src/edit/nodeOrigins.ts:40 (follow)                                            |     5 |     1 | medium   |
| D27 | Section field names containing dots make the condition picker resolve a field to the wrong type                                                | packages/prefs/src/edit/conditionLeaves.ts:61 (conditionLeaves)                               |     6 |     2 | medium   |
| D28 | An enum field shared by several union variants shows only the first variant's options in the condition picker                                  | packages/prefs/src/edit/conditionLeaves.ts:45 (fieldsOf)                                      |     6 |     3 | medium   |
| D29 | A bigint in schema metadata, which is supported, makes draft packing fail so the draft cannot reopen                                           | packages/prefs/src/edit/draft.ts:311 (openDraft), packages/prefs/src/edit/draft.ts:110 (pack) |     6 |     3 | medium   |
| D30 | The Default control of a non-clearable enum lets the user clear its default                                                                    | packages/prefs/src/edit/kindSchemas.ts:89 (valueAttr)                                         |     6 |     1 | medium   |
| D31 | The condition picker offers a nested union's fields that only one variant has, as if every variant had them                                    | packages/prefs/src/edit/conditionLeaves.ts:45 (fieldsOf)                                      |     7 |     1 | medium   |
| D32 | Renaming a layout's own setting leaves conditions that read it pointing at the old key                                                         | packages/prefs/src/edit/layoutEdit.ts:8 (renameLayoutKey)                                     |     7 |     2 | medium   |
| D33 | Renaming a union tag leaves the union's default naming a variant that no longer exists                                                         | packages/prefs/src/edit/kindAttrTable.ts:83 (KIND_ATTRS union tag)                            |     7 |     1 | medium   |
| D34 | Converting to a custom kind can throw when the options attribute is not an enum's                                                              | packages/prefs/src/edit/kindSchemas.ts:266 (carriesDefault)                                   |     7 |     1 | medium   |
| D35 | In-memory folds share the caller's saved array, so the folds change when the caller reuses that array                                          | packages/prefs/src/edit/folds.ts:49 (createFolds)                                             |     7 |     1 | low      |
| D36 | Converting a clearable registered enum to a plain enum gives it an invalid default                                                             | packages/prefs/src/edit/kindSchemas.ts:315 (convertLeaf)                                      |     8 |     1 | medium   |
