# prefs-schema.conditions: saturation

Repeated blind reviews of the area `prefs-schema.conditions` (10 files, 991 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report prefs-schema.conditions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.33 |    $0.03 |     2.3 |
|   3 | codex  |        8 |   1 |       13 |   6 |   7 |       14.7 |    1.7 |    13.8% | $0.20 |    $0.04 |     1.6 |
|   4 | codex  |       11 |   4 |       16 |   7 |   4 |       20.6 |    4.6 |    16.9% | $0.28 |    $0.05 |     2.0 |
|   5 | codex  |       11 |   1 |       17 |   5 |   5 |       19.0 |    2.0 |     8.1% | $0.19 |    $0.06 |     1.6 |
|   6 | codex  |        8 |   7 |       24 |  12 |   5 |       36.0 |   12.0 |    21.4% | $0.35 |    $0.06 |     1.6 |
|   7 | codex  |        5 |   3 |       27 |  13 |   7 |       37.3 |   10.3 |    20.8% | $0.31 |    $0.06 |     1.1 |
|   8 | codex  |        4 |   1 |       28 |  11 |  10 |       33.3 |    5.3 |    15.3% | $0.31 |    $0.07 |     0.9 |
|   9 | codex  |        5 |   2 |       30 |  12 |  10 |       36.4 |    6.4 |    16.3% | $0.34 |    $0.08 |     1.2 |
|  10 | codex  |        4 |   0 |       30 |  10 |  11 |       34.1 |    4.1 |    12.4% | $0.31 |    $0.09 |     1.1 |
|  11 | codex  |        5 |   2 |       32 |  12 |   9 |       39.3 |    7.3 |    14.9% | $0.30 |    $0.09 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       20.1 |    5.1 |    19.6% |       – |
| all sources | Chao2     |        17 |       32 |       11.0 |    8.5 |    15.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                                                                                       | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | prefAliasedLeaf draws the target's disabledReason and hidden in place of the alias's own     | packages/prefs-schema/src/alias.ts:51 (prefAliasedLeaf)                                                                     |     1 |     2 | medium   |
| D2  | Builder option objects can overwrite the builder's required arguments                        | packages/prefs-schema/src/build.ts:15 (leaf)                                                                                |     2 |     2 | medium   |
| D3  | Enum shorthand leaves supplementary-plane initial letters lowercase                          | packages/prefs-schema/src/build.ts:17 (labeled)                                                                             |     2 |     4 | low      |
| D4  | A sparse condition array passes validation and can enable a control                          | packages/prefs-schema/src/condition.ts:96 (isPrefCondition)                                                                 |     2 |     4 | low      |
| D5  | A cyclic condition crashes schema resolution                                                 | packages/prefs-schema/src/condition.ts:96 (isPrefCondition)                                                                 |     2 |     3 | low      |
| D6  | Group condition resolution rewrites app-defined leaf data                                    | packages/prefs-schema/src/groupConditions.ts:63 (resolveNode)                                                               |     2 |     2 | low      |
| D7  | A decreasing reciprocal unit leaves a lone bound on the wrong end                            | packages/prefs-schema/src/helpers.ts:59 (decreasing)                                                                        |     2 |     4 | medium   |
| D8  | Inward display rounding can produce a bound outside the stored range                         | packages/prefs-schema/src/helpers.ts:86 (shownBound)                                                                        |     2 |     3 | low      |
| D9  | An empty root group key makes two preferences share one path                                 | packages/prefs-schema/src/helpers.ts:225 (prefLeaves)                                                                       |     2 |     2 | low      |
| D10 | Nesting overlapping paths mutates the caller's input values                                  | packages/prefs-schema/src/helpers.ts:256 (nestPrefValues)                                                                   |     2 |     4 | medium   |
| D11 | An unresolved alias cannot be found by its displayed name                                    | packages/prefs-schema/src/helpers.ts:297 (filterPrefSubtree)                                                                |     2 |     1 | low      |
| D12 | A large linear unit offset changes the displayed step                                        | packages/prefs-schema/src/helpers.ts:39 (prefDisplayBounds)                                                                 |     2 |     4 | medium   |
| D13 | Resolving group conditions returns a type that still promises the removed fields.            | packages/prefs-schema/src/groupConditions.ts:77 (resolvePrefGroupConditions)                                                |     3 |     2 | low      |
| D14 | Identity-cached group resolution returns stale results after the schema is edited in place.  | packages/prefs-schema/src/groupConditions.ts:70 (resolvePrefGroupConditions)                                                |     4 |     2 | medium   |
| D15 | A condition containing an infinite number changes meaning after JSON export.                 | packages/prefs-schema/src/condition.ts:67 (isValue)                                                                         |     4 |     1 | medium   |
| D16 | Validation and evaluation can take different paths for the same type-checked condition.      | packages/prefs-schema/src/condition.ts:54 (PrefCondition)                                                                   |     4 |     1 | medium   |
| D17 | The action label documentation omits the fallback to the registered label.                   | packages/prefs-schema/src/action.ts:31 (PrefAction)                                                                         |     4 |     1 | low      |
| D18 | Action-run order is ignored in settings menus                                                | packages/prefs-schema/src/action.ts:57 (PrefActions.order)                                                                  |     5 |     1 | medium   |
| D19 | An action leaf can declare neither a registered action nor a callback                        | packages/prefs-schema/src/action.ts:24 (PrefAction)                                                                         |     6 |     1 | low      |
| D20 | Builder return types can promise options that the call never supplied                        | packages/prefs-schema/src/build.ts:55 (pref.number)                                                                         |     6 |     2 | low      |
| D21 | Builder options can introduce a clearable leaf whose return type says it is pinned           | packages/prefs-schema/src/build.ts:55 (pref.number)                                                                         |     6 |     5 | medium   |
| D22 | Section members with the same key silently share one value path                              | packages/prefs-schema/src/helpers.ts:128 (prefSectionLeaves)                                                                |     6 |     3 | medium   |
| D23 | Flattening values emits entries for leaves that cannot hold a value                          | packages/prefs-schema/src/helpers.ts:316 (flattenPrefValues)                                                                |     6 |     2 | low      |
| D24 | Condition validation rejects a typed combinator with an explicit undefined optional field    | packages/prefs-schema/src/condition.ts:79 (formOf)                                                                          |     6 |     2 | medium   |
| D25 | Validating reused condition parts can take exponential time                                  | packages/prefs-schema/src/condition.ts:103 (wellFormed)                                                                     |     6 |     1 | low      |
| D26 | An extra metadata field makes an operator-free condition true even when the value is false   | packages/prefs-schema/src/condition.ts:120 (testHolds)                                                                      |     7 |     3 | medium   |
| D27 | Enum builders lose the stored-value type when the caller supplies the option type explicitly | packages/prefs-schema/src/build.ts:81 (pref.enum)                                                                           |     7 |     1 | medium   |
| D28 | A nested update turns an existing list value into a plain object                             | packages/prefs-schema/src/helpers.ts:288 (writeAt)                                                                          |     7 |     3 | medium   |
| D29 | Group resolution rewrites custom renderer data named activeIf                                | packages/prefs-schema/src/groupConditions.ts:41 (resolveNode)                                                               |     8 |     1 | low      |
| D30 | Rounded display bounds can drop a valid endpoint after subtracting a unit offset             | packages/prefs-schema/src/helpers.ts:85 (shownBound)                                                                        |     9 |     1 | medium   |
| D31 | A decreasing logarithmic unit can put a single maximum on the wrong end                      | packages/prefs-schema/src/helpers.ts:60 (decreasing)                                                                        |     9 |     2 | medium   |
| D32 | Group resolution and schema lookup disagree on a section that retains children               | packages/prefs-schema/src/groupConditions.ts:40 (resolveNode)                                                               |    11 |     1 | low      |
| D33 | Pruned subtrees still promise all of their original keys in their return type                | packages/prefs-schema/src/helpers.ts:220 (visiblePrefSubtree), packages/prefs-schema/src/helpers.ts:339 (filterPrefSubtree) |    11 |     1 | medium   |
