# prefs-kernel_1: saturation

Repeated blind reviews of the area `prefs-kernel_1` (11 files, 945 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr ledger report prefs-kernel_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.46 |    $0.09 |     2.7 |
|   2 | codex  |        6 |   4 |        9 |   7 |   2 |       15.1 |    6.1 |    40.5% | $0.43 |    $0.10 |     2.2 |
|   3 | codex  |        7 |   3 |       12 |   8 |   2 |       22.7 |   10.7 |    35.6% | $0.48 |    $0.11 |     2.3 |
|   4 | codex  |        7 |   2 |       14 |   7 |   5 |       17.7 |    3.7 |    19.0% | $0.43 |    $0.13 |     2.4 |
|   5 | codex  |        6 |   2 |       16 |   8 |   5 |       21.1 |    5.1 |    19.7% | $0.43 |    $0.14 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       31 |       44.4 |   13.4 |    26.2% |       – |
| claude      | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        22 |       31 |        5.0 |   15.3 |    25.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                                                        | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | prefAliasedLeaf draws the target's disabledReason and hidden in place of the alias's own    | packages/prefs-schema/src/alias.ts:51 (prefAliasedLeaf)                      |     – |     0 | medium   |
| D2  | A sparse condition array passes validation and can enable a control                         | packages/prefs-schema/src/condition.ts:96 (isPrefCondition)                  |     – |     0 | low      |
| D3  | A cyclic condition crashes schema resolution                                                | packages/prefs-schema/src/condition.ts:96 (isPrefCondition)                  |     – |     0 | low      |
| D4  | Group condition resolution rewrites app-defined leaf data                                   | packages/prefs-schema/src/groupConditions.ts:63 (resolveNode)                |     – |     0 | low      |
| D5  | Resolving group conditions returns a type that still promises the removed fields.           | packages/prefs-schema/src/groupConditions.ts:77 (resolvePrefGroupConditions) |     – |     0 | low      |
| D6  | Identity-cached group resolution returns stale results after the schema is edited in place. | packages/prefs-schema/src/groupConditions.ts:70 (resolvePrefGroupConditions) |     – |     0 | medium   |
| D7  | A condition containing an infinite number changes meaning after JSON export.                | packages/prefs-schema/src/condition.ts:67 (isValue)                          |     – |     0 | medium   |
| D8  | Validation and evaluation can take different paths for the same type-checked condition.     | packages/prefs-schema/src/condition.ts:54 (PrefCondition)                    |     – |     0 | medium   |
| D9  | The action label documentation omits the fallback to the registered label.                  | packages/prefs-schema/src/action.ts:31 (PrefAction)                          |     – |     0 | low      |
| D10 | Action-run order is ignored in settings menus                                               | packages/prefs-schema/src/action.ts:57 (PrefActions.order)                   |     – |     0 | medium   |
| D11 | An action leaf can declare neither a registered action nor a callback                       | packages/prefs-schema/src/action.ts:24 (PrefAction)                          |     – |     0 | low      |
| D12 | Condition validation rejects a typed combinator with an explicit undefined optional field   | packages/prefs-schema/src/condition.ts:79 (formOf)                           |     – |     0 | medium   |
| D13 | Validating reused condition parts can take exponential time                                 | packages/prefs-schema/src/condition.ts:103 (wellFormed)                      |     – |     0 | low      |
| D14 | An extra metadata field makes an operator-free condition true even when the value is false  | packages/prefs-schema/src/condition.ts:120 (testHolds)                       |     – |     0 | medium   |
| D15 | Group resolution rewrites custom renderer data named activeIf                               | packages/prefs-schema/src/groupConditions.ts:41 (resolveNode)                |     – |     0 | low      |
| D16 | Group resolution and schema lookup disagree on a section that retains children              | packages/prefs-schema/src/groupConditions.ts:40 (resolveNode)                |     – |     0 | low      |
| D17 | An alias name fails to replace an action leaf's explicit button label                       | packages/prefs-kernel/src/alias.ts:59 (prefAliasedLeaf)                      |     1 |     5 | medium   |
| D18 | The registered-action builder accepts a callback it can never run                           | packages/prefs-kernel/src/build.ts:114 (pref.action)                         |     1 |     2 | low      |
| D19 | Rounded display bounds can reuse a tick that fails their own inverse check                  | packages/prefs-kernel/src/displayBounds.ts:103 (shownBound)                  |     1 |     5 | medium   |
| D20 | Branch builders can copy a discriminator that changes how the result is walked              | packages/prefs-kernel/src/build.ts:95 (pref.group)                           |     1 |     1 | medium   |
| D21 | Action callbacks are promised value access on a standalone button that discards writes      | packages/prefs-kernel/src/action.ts:4 (PrefActionContext)                    |     1 |     1 | low      |
| D22 | A stored stop outside a nonlinear unit's domain becomes a NaN slider stop                   | packages/prefs-kernel/src/displayBounds.ts:48 (shownStops)                   |     2 |     2 | medium   |
| D23 | Builders can return a leaf with its required description missing                            | packages/prefs-kernel/src/build.ts:26 (builtLeaf)                            |     2 |     2 | low      |
| D24 | Action leaves accept storage options that can never take effect                             | packages/prefs-kernel/src/action.ts:19 (PrefActionBase)                      |     2 |     2 | low      |
| D25 | A cyclic condition overflows the stack when a surface evaluates it                          | packages/prefs-kernel/src/condition.ts:123 (eachPartOnce)                    |     2 |     1 | low      |
| D26 | Builders lose the stored value type when encoding is passed through an optional option      | packages/prefs-kernel/src/build.ts:19 (PrefBuiltLeaf)                        |     3 |     3 | medium   |
| D27 | A group-aware condition reader still triggers the unresolved-group warning                  | packages/prefs-kernel/src/condition.ts:182 (prefConditionHolds)              |     3 |     1 | low      |
| D28 | An alias drops its own full-width row setting                                               | packages/prefs-kernel/src/alias.ts:53 (prefAliasedLeaf)                      |     3 |     1 | low      |
| D29 | A chain of aliases bypasses an intermediate alias's disabled condition                      | packages/prefs-kernel/src/alias.ts:22 (prefAliasTarget)                      |     4 |     1 | medium   |
| D30 | A nonlinear step at the upper end can be measured outside the range                         | packages/prefs-kernel/src/displayBounds.ts:87 (nonlinearStep)                |     4 |     2 | medium   |
| D31 | Run-only preference actions are inert in menus despite the documented firing contract       | packages/prefs-kernel/src/action.ts:40 (PrefAction)                          |     5 |     1 | medium   |
| D32 | Nonlinear units can turn a slider's infinity stop into a finite value on read or write      | packages/prefs-kernel/src/displayBounds.ts:36 (prefDisplayBounds)            |     5 |     1 | medium   |
