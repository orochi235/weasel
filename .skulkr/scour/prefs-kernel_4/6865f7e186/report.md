# prefs-kernel_4: saturation

Repeated blind reviews of the area `prefs-kernel_4` (4 files, 817 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report prefs-kernel_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.33 |    $0.11 |     1.6 |
|   2 | codex  |        4 |   1 |        4 |   1 |   3 |        4.1 |    0.1 |     2.0% | $0.38 |    $0.18 |     2.1 |
|   3 | codex  |        4 |   1 |        5 |   2 |   0 |        5.7 |    0.7 |     9.1% | $0.39 |    $0.22 |     2.0 |
|   4 | codex  |        4 |   3 |        8 |   5 |   0 |       15.5 |    7.5 |    28.6% | $0.35 |    $0.18 |     1.4 |
|   5 | codex  |        5 |   1 |        9 |   5 |   1 |       13.0 |    4.0 |    22.7% | $0.45 |    $0.21 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        16 |       35 |       48.1 |   13.1 |    16.4% |       – |
| claude      | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        21 |       35 |        5.0 |   11.5 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Scope override proposals bypass preference repair.                                                     | packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)                                                          |     – |     0 | medium   |
| D2  | Using an unresolved scope as the fallback can cause an infinite loop.                                  | packages/prefs-schema/src/scope.ts:134 (prefScopeValue)                                                                |     – |     0 | low      |
| D3  | Numeric option names override the declared order when weighted reads tie.                              | packages/prefs-schema/src/scope.ts:123 (weighScope)                                                                    |     – |     0 | low      |
| D4  | Scope detection misclassifies an ordinary map with two matching keys as a scope.                       | packages/prefs-schema/src/scope.ts:62 (isPrefScope)                                                                    |     – |     0 | low      |
| D5  | The scopes declaration incorrectly tells readers that open settings can be split and joined.           | packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)                                                              |     – |     0 | low      |
| D6  | Multiplying weights across nested scopes can turn unequal finite weights into ties.                    | packages/prefs-schema/src/scope.ts:124 (weighScope)                                                                    |     – |     0 | low      |
| D7  | Conditions decode a field of a lifted object without including its lifted sibling fields.              | packages/prefs-schema/src/shown.ts:43 (prefShownReader)                                                                |     – |     0 | medium   |
| D8  | Icon field documentation describes names that the schema types reject.                                 | packages/prefs-schema/src/schema.ts:83 (PrefBase.icon), packages/prefs-schema/src/schema.ts:207 (PrefEnumBase.options) |     – |     0 | low      |
| D9  | The first scoped edit can change the migrated value of an untouched option.                            | packages/prefs-schema/src/scope.ts:167 (writeDeclared)                                                                 |     – |     0 | medium   |
| D10 | Adding a closed override to an existing leaf can leave the lookup open.                                | packages/prefs-schema/src/scopeSpec.ts:39 (prefOverridesLookup)                                                        |     – |     0 | low      |
| D11 | The open leaf type admits incomplete built-in enum declarations.                                       | packages/prefs-schema/src/schema.ts:249 (PrefCustom)                                                                   |     – |     0 | medium   |
| D12 | An adjacent pair declaration is dropped when its lead already belongs to a pair.                       | packages/prefs-schema/src/schema.ts:362 (prefPairRows)                                                                 |     – |     0 | low      |
| D13 | An unset selector can select the literal string option "undefined".                                    | packages/prefs-schema/src/scope.ts:81 (selectionWeights)                                                               |     – |     0 | low      |
| D14 | Conditions lift scalar siblings with the first variant's object schema                                 | packages/prefs-schema/src/shown.ts:70 (siblingsOf)                                                                     |     – |     0 | medium   |
| D15 | Conditions skip the scalar lift for array-backed objects                                               | packages/prefs-schema/src/shown.ts:69 (siblingsOf)                                                                     |     – |     0 | medium   |
| D16 | A nested override supplied by the declaration stops being scoped after one write                       | packages/prefs-schema/src/scope.ts:226 (writeDeclared)                                                                 |     – |     0 | medium   |
| D17 | Weighted reads can throw on a compact shared scope                                                     | packages/prefs-schema/src/scope.ts:167 (scaled)                                                                        |     – |     0 | low      |
| D18 | The open leaf type lets incomplete built-in schemas reach built-in handlers                            | packages/prefs-schema/src/schema.ts:389 (PrefLeaf)                                                                     |     – |     0 | medium   |
| D19 | Pair declarations that share a later field assign conflicting rows                                     | packages/prefs-schema/src/schema.ts:373 (prefPairRows)                                                                 |     – |     0 | medium   |
| D20 | Conditions skip encoding when a map field resolves through the fallback key                            | packages/prefs-schema/src/shown.ts:55 (shownReaderOver)                                                                |     – |     0 | medium   |
| D21 | A blend drops the default contribution when a nested selector has no selection                         | packages/prefs-kernel/src/scope.ts:150 (weighScope)                                                                    |     1 |     4 | medium   |
| D22 | Assigning a clearable enum to PrefLeaf bypasses its default constraint                                 | packages/prefs-kernel/src/schema.ts:358 (PrefLeaf)                                                                     |     1 |     4 | medium   |
| D23 | Condition decoding can use the schema of a different map entry from the one read                       | packages/prefs-kernel/src/shown.ts:67 (shownReaderOver)                                                                |     1 |     5 | medium   |
| D24 | Clearing an edited member of a nested proposal loses its proposed value                                | packages/prefs-kernel/src/scope.ts:237 (writeDeclared)                                                                 |     2 |     2 | medium   |
| D25 | A scoped default on a clearable leaf is ignored by the condition reader                                | packages/prefs-kernel/src/schema.ts:117 (PrefBase.defaultScope)                                                        |     3 |     1 | medium   |
| D26 | PrefLeaf accepts incomplete built-in declarations and isPrefCoreLeaf narrows them as complete          | packages/prefs-kernel/src/schema.ts:353 (isPrefCoreLeaf)                                                               |     4 |     1 | medium   |
| D27 | Creating an inner shared scope activates proposals for untouched selections                            | packages/prefs-kernel/src/scope.ts:231 (writeDeclared)                                                                 |     4 |     1 | medium   |
| D28 | A proposed option can send form reads into an infinite scope loop                                      | packages/prefs-kernel/src/scopeSpec.ts:40 (prefOverridesLookup)                                                        |     4 |     1 | medium   |
| D29 | Repeated enum option values skew weighted preference reads                                             | packages/prefs-kernel/src/scope.ts:185 (inOrder)                                                                       |     5 |     1 | medium   |
| D30 | repairPrefValue throws on a list or map leaf with no item, which status.ts says an app's leaf may have | packages/prefs-schema/src/repair.ts:118 (repairMap), packages/prefs-schema/src/repair.ts:133 (repairList)              |     – |     0 | medium   |
| D31 | List repair leaves sparse entries unvalidated.                                                         | packages/prefs-schema/src/repair.ts:124 (repairList)                                                                   |     – |     0 | low      |
| D32 | Paint repair accepts a truncated gradient that crashes its preview.                                    | packages/prefs-schema/src/repair.ts:51 (repairPrefValue)                                                               |     – |     0 | medium   |
| D33 | Compound repair discards validator changes from one signed zero to the other.                          | packages/prefs-schema/src/repair.ts:86 (repairFields)                                                                  |     – |     0 | low      |
| D34 | Tag-bearing class instances bypass union field repair.                                                 | packages/prefs-schema/src/repair.ts:64 (repairPrefValue)                                                               |     – |     0 | low      |
| D35 | Repairing a union value on read can remove or change the discriminator of its active variant.          | packages/prefs-schema/src/repair.ts:63 (repairPrefValue)                                                               |     – |     0 | low      |
| D36 | Repair accepts an absent object value as a scalar while field reads reject it                          | packages/prefs-kernel/src/repair.ts:110 (repairScalar)                                                                 |     – |     0 | medium   |
| D37 | A registered validator can throw out of a preference read                                              | packages/prefs-kernel/src/repair.ts:71 (repairPrefValue)                                                               |     – |     0 | medium   |
| D38 | List validation skips item repair when the stored value is the default array by reference              | packages/prefs-kernel/src/repair.ts:139 (repairList)                                                                   |     – |     0 | low      |
| D39 | Repairing an object field can overwrite an earlier repair to its descendant                            | packages/prefs-kernel/src/repair.ts:87 (repairFields)                                                                  |     – |     0 | medium   |
| D40 | Object repair treats decorative rows as value fields                                                   | packages/prefs-kernel/src/repair.ts:86 (repairFields)                                                                  |     – |     0 | low      |
