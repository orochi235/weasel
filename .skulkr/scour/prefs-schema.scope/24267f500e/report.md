# prefs-schema.scope: saturation

Repeated blind reviews of the area `prefs-schema.scope` (7 files, 893 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.39, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.39. `skulkr scour report prefs-schema.scope` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.33 |    $0.04 |     1.9 |
|   3 | codex  |        7 |   3 |       11 |   7 |   4 |       15.1 |    4.1 |    29.7% | $0.26 |    $0.05 |     1.8 |
|   4 | codex  |       10 |   4 |       15 |   9 |   2 |       30.2 |   15.2 |    31.4% | $0.37 |    $0.06 |     2.6 |
|   5 | codex  |        8 |   3 |       18 |  10 |   4 |       28.0 |   10.0 |    25.3% | $0.27 |    $0.07 |     1.8 |
|   6 | codex  |        8 |   1 |       19 |   9 |   3 |       30.3 |   11.3 |    19.4% | $0.18 |    $0.07 |     1.2 |
|   7 | codex  |        6 |   6 |       25 |  15 |   3 |       57.1 |   32.1 |    29.9% | $0.29 |    $0.07 |     1.0 |
|   8 | codex  |        4 |   1 |       26 |  13 |   6 |       38.3 |   12.3 |    22.5% | $0.27 |    $0.08 |     0.9 |
|   9 | codex  |        5 |   0 |       26 |  10 |   7 |       32.3 |    6.3 |    15.2% | $0.32 |    $0.09 |     1.1 |
|  10 | codex  |        4 |   0 |       26 |   9 |   6 |       32.1 |    6.1 |    13.1% | $0.29 |    $0.10 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        7.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        16 |       26 |       10.0 |    5.0 |    11.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | repairPrefValue throws on a list or map leaf with no item, which status.ts says an app's leaf may have | packages/prefs-schema/src/repair.ts:118 (repairMap), packages/prefs-schema/src/repair.ts:133 (repairList)              |     1 |     1 | medium   |
| D2  | List repair leaves sparse entries unvalidated.                                                         | packages/prefs-schema/src/repair.ts:124 (repairList)                                                                   |     2 |     5 | low      |
| D3  | Paint repair accepts a truncated gradient that crashes its preview.                                    | packages/prefs-schema/src/repair.ts:51 (repairPrefValue)                                                               |     2 |     3 | medium   |
| D4  | Scope override proposals bypass preference repair.                                                     | packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)                                                          |     2 |     5 | medium   |
| D5  | Using an unresolved scope as the fallback can cause an infinite loop.                                  | packages/prefs-schema/src/scope.ts:134 (prefScopeValue)                                                                |     2 |     2 | low      |
| D6  | Numeric option names override the declared order when weighted reads tie.                              | packages/prefs-schema/src/scope.ts:123 (weighScope)                                                                    |     2 |     1 | low      |
| D7  | Scope detection misclassifies an ordinary map with two matching keys as a scope.                       | packages/prefs-schema/src/scope.ts:62 (isPrefScope)                                                                    |     2 |     1 | low      |
| D8  | The scopes declaration incorrectly tells readers that open settings can be split and joined.           | packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)                                                              |     2 |     4 | low      |
| D9  | Multiplying weights across nested scopes can turn unequal finite weights into ties.                    | packages/prefs-schema/src/scope.ts:124 (weighScope)                                                                    |     3 |     3 | low      |
| D10 | Conditions decode a field of a lifted object without including its lifted sibling fields.              | packages/prefs-schema/src/shown.ts:43 (prefShownReader)                                                                |     3 |     3 | medium   |
| D11 | Icon field documentation describes names that the schema types reject.                                 | packages/prefs-schema/src/schema.ts:83 (PrefBase.icon), packages/prefs-schema/src/schema.ts:207 (PrefEnumBase.options) |     3 |     1 | low      |
| D12 | The first scoped edit can change the migrated value of an untouched option.                            | packages/prefs-schema/src/scope.ts:167 (writeDeclared)                                                                 |     4 |     3 | medium   |
| D13 | Adding a closed override to an existing leaf can leave the lookup open.                                | packages/prefs-schema/src/scopeSpec.ts:39 (prefOverridesLookup)                                                        |     4 |     1 | low      |
| D14 | The open leaf type admits incomplete built-in enum declarations.                                       | packages/prefs-schema/src/schema.ts:249 (PrefCustom)                                                                   |     4 |     2 | medium   |
| D15 | Compound repair discards validator changes from one signed zero to the other.                          | packages/prefs-schema/src/repair.ts:86 (repairFields)                                                                  |     4 |     1 | low      |
| D16 | Tag-bearing class instances bypass union field repair.                                                 | packages/prefs-schema/src/repair.ts:64 (repairPrefValue)                                                               |     5 |     1 | low      |
| D17 | An adjacent pair declaration is dropped when its lead already belongs to a pair.                       | packages/prefs-schema/src/schema.ts:362 (prefPairRows)                                                                 |     5 |     1 | low      |
| D18 | An unset selector can select the literal string option "undefined".                                    | packages/prefs-schema/src/scope.ts:81 (selectionWeights)                                                               |     5 |     2 | low      |
| D19 | Repairing a union value on read can remove or change the discriminator of its active variant.          | packages/prefs-schema/src/repair.ts:63 (repairPrefValue)                                                               |     6 |     1 | low      |
| D20 | Conditions lift scalar siblings with the first variant's object schema                                 | packages/prefs-schema/src/shown.ts:70 (siblingsOf)                                                                     |     7 |     2 | medium   |
| D21 | Conditions skip the scalar lift for array-backed objects                                               | packages/prefs-schema/src/shown.ts:69 (siblingsOf)                                                                     |     7 |     3 | medium   |
| D22 | A nested override supplied by the declaration stops being scoped after one write                       | packages/prefs-schema/src/scope.ts:226 (writeDeclared)                                                                 |     7 |     2 | medium   |
| D23 | Weighted reads can throw on a compact shared scope                                                     | packages/prefs-schema/src/scope.ts:167 (scaled)                                                                        |     7 |     3 | low      |
| D24 | The open leaf type lets incomplete built-in schemas reach built-in handlers                            | packages/prefs-schema/src/schema.ts:389 (PrefLeaf)                                                                     |     7 |     4 | medium   |
| D25 | Pair declarations that share a later field assign conflicting rows                                     | packages/prefs-schema/src/schema.ts:373 (prefPairRows)                                                                 |     7 |     2 | medium   |
| D26 | Conditions skip encoding when a map field resolves through the fallback key                            | packages/prefs-schema/src/shown.ts:55 (shownReaderOver)                                                                |     8 |     3 | medium   |
