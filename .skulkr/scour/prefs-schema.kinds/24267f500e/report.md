# prefs-schema.kinds: saturation

Repeated blind reviews of the area `prefs-schema.kinds` (4 files, 902 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D41 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr ledger report prefs-schema.kinds` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   0 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.00 |     0.2 |
|   2 | codex  |       11 |  10 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.25 |    $0.02 |     1.8 |
|   3 | codex  |       12 |   6 |       18 |  12 |   5 |       27.6 |    9.6 |    33.9% | $0.23 |    $0.03 |     2.4 |
|   4 | codex  |       13 |   4 |       22 |  10 |   9 |       26.2 |    4.2 |    16.4% | $0.29 |    $0.04 |     2.3 |
|   5 | codex  |       12 |   4 |       26 |  13 |   5 |       39.5 |   13.5 |    21.8% | $0.27 |    $0.04 |     2.0 |
|   6 | codex  |        6 |   5 |       31 |  18 |   5 |       58.0 |   27.0 |    28.9% | $0.33 |    $0.04 |     1.3 |
|   7 | codex  |        8 |   3 |       34 |  17 |   9 |       47.8 |   13.8 |    22.6% | $0.33 |    $0.05 |     1.3 |
|   8 | codex  |        7 |   7 |       41 |  24 |   9 |       69.0 |   28.0 |    30.5% | $0.41 |    $0.05 |     2.4 |
|   9 | codex  |        5 |   3 |       44 |  25 |  11 |       69.3 |   25.3 |    29.6% | $0.39 |    $0.06 |     2.4 |
|  10 | codex  |        6 |   0 |       44 |  21 |  13 |       59.3 |   15.3 |    22.5% | $0.35 |    $0.06 |     2.6 |
|  11 | codex  |        8 |   2 |       46 |  21 |  12 |       62.7 |   16.7 |    20.9% | $0.41 |    $0.07 |     3.3 |
|  12 | codex  |        6 |   0 |       46 |  21 |  11 |       64.4 |   18.4 |    20.0% | $0.38 |    $0.08 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.2 |    3.2 |    10.0% |       – |
| all sources | Chao2     |        18 |       47 |       12.0 |   15.7 |    18.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                          | where                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | A condition treats any scope-shaped value as a split value, even on a leaf with no scopes       | packages/prefs-schema/src/judge.ts:150 (shownValue)                |     1 |     1 | low      |
| D2  | A condition reads a cleared clearable number as its default, while the form shows it empty      | packages/prefs-schema/src/judge.ts:164 (unsetValue)                |     1 |     5 | medium   |
| D3  | Conditions descending into a custom-rendered list or map can throw                              | packages/prefs-schema/src/holding.ts:70 (insideLeaf)               |     2 |     2 | medium   |
| D4  | A text-only overlay row can shadow a real setting                                               | packages/prefs-schema/src/holding.ts:110 (prefSchemaHolding)       |     2 |     3 | medium   |
| D5  | Clearing a nonexistent nested field can delete a scalar sibling value                           | packages/prefs-schema/src/object.ts:46 (withField)                 |     2 |     4 | medium   |
| D6  | Conditions fill in fields for scalar values whose controls show blank                           | packages/prefs-schema/src/judge.ts:135 (fieldValue)                |     2 |     1 | medium   |
| D7  | A fallback schema's split value ignores an overlay selector                                     | packages/prefs-schema/src/judge.ts:94 (prefReader)                 |     2 |     3 | medium   |
| D8  | Dots in user-entered map keys make their values unreadable to conditions                        | packages/prefs-schema/src/judge.ts:147 (entryAt)                   |     2 |     5 | medium   |
| D9  | A malformed group default silently discards the caller's override                               | packages/prefs-schema/src/params.ts:140 (defaultsIn)               |     2 |     2 | medium   |
| D10 | PrefValueOf types encoded settings as their displayed choices                                   | packages/prefs-schema/src/paths.ts:53 (PrefValueOf)                |     2 |     3 | medium   |
| D11 | A missing collection entry can satisfy a condition through its encoder                          | packages/prefs-schema/src/judge.ts:150 (entryAt)                   |     2 |     2 | medium   |
| D12 | Store value types omit undefined for valid unset numbers and enums                              | packages/prefs-schema/src/paths.ts:52 (PrefValueOf)                |     2 |     1 | medium   |
| D13 | A collection with no schema for an entry field blocks condition lookup in the over schema.      | packages/prefs-schema/src/holding.ts:72 (insideLeaf)               |     3 |     1 | medium   |
| D14 | Condition decoding loses sibling fields when an object field is lifted from a scalar.           | packages/prefs-schema/src/judge.ts:100 (prefReader)                |     3 |     1 | medium   |
| D15 | Condition reads ignore list length limits.                                                      | packages/prefs-schema/src/judge.ts:129 (fieldValue)                |     3 |     2 | medium   |
| D16 | An obsolete inline enum default prevents a valid external default from taking effect.           | packages/prefs-schema/src/params.ts:144 (defaultsIn)               |     3 |     3 | low      |
| D17 | Dotted path types omit numeric schema keys.                                                     | packages/prefs-schema/src/paths.ts:10 (PrefPath)                   |     3 |     1 | low      |
| D18 | Union value types expose dotted field paths as literal property names.                          | packages/prefs-schema/src/paths.ts:40 (PrefFieldsOf)               |     3 |     3 | medium   |
| D19 | A condition can receive a scope record instead of the numeric value of a nested field.          | packages/prefs-schema/src/judge.ts:141 (fieldValue)                |     4 |     1 | medium   |
| D20 | An invalid union tag prevents the condition reader from falling back to the default variant.    | packages/prefs-schema/src/judge.ts:132 (fieldValue)                |     4 |     1 | medium   |
| D21 | Layered condition decoding can select a different union variant than the value reader.          | packages/prefs-schema/src/judge.ts:94 (prefReader)                 |     4 |     1 | medium   |
| D22 | A malformed group override silently falls back to the group's member defaults.                  | packages/prefs-schema/src/params.ts:140 (defaultsIn)               |     4 |     2 | medium   |
| D23 | A shorter declared path hides a more specific compound declaration.                             | packages/prefs-schema/src/holding.ts:43 (amongFields)              |     5 |     1 | low      |
| D24 | A form reader ignores the selected branch of a stored scope after the preference is redeclared. | packages/prefs-schema/src/judge.ts:158 (shownValue)                |     5 |     1 | medium   |
| D25 | An object literal's default becomes the type of the entire preference.                          | packages/prefs-schema/src/paths.ts:64 (PrefValueOf)                |     5 |     1 | medium   |
| D26 | An inherited field's encoder receives the overlay object's defaults.                            | packages/prefs-schema/src/judge.ts:56 (prefJudge)                  |     5 |     1 | medium   |
| D27 | A root-path condition into a list or map entry compares the stored form, not the shown one      | packages/prefs-schema/src/holding.ts:68 (insideLeaf)               |     – |     0 | low      |
| D28 | Schema ordering can split the items for a stored key                                            | packages/prefs-schema/src/order.ts:35 (resolveOrder)               |     6 |     2 | low      |
| D29 | Dotted union tags are typed as literal object keys                                              | packages/prefs-schema/src/paths.ts:102 (PrefHeldValueOf)           |     6 |     2 | medium   |
| D30 | Clearing a missing nested field can delete its parent object                                    | packages/prefs-schema/src/object.ts:53 (withField)                 |     6 |     2 | low      |
| D31 | Dotted keys in scalar maps have no schema leaf at their entry path                              | packages/prefs-schema/src/holding.ts:108 (prefEntrySplit)          |     6 |     2 | medium   |
| D32 | Encoded auto values disappear from conditions on unset fields                                   | packages/prefs-schema/src/judge.ts:181 (shownValue)                |     6 |     1 | medium   |
| D33 | Dotted union tags prevent variant-specific field decoding                                       | packages/prefs-schema/src/holding.ts:80 (insideLeaf)               |     7 |     1 | medium   |
| D34 | Builder-made encoded leaves expose the control type as their stored type                        | packages/prefs-schema/src/paths.ts:91 (PrefHeldValueOf)            |     7 |     1 | medium   |
| D35 | Widened enums can return undefined through a string-only value type                             | packages/prefs-schema/src/paths.ts:87 (PrefUnsetValueOf)           |     7 |     1 | medium   |
| D36 | Paint leaves expose an opacity option the paint field ignores                                   | packages/prefs-schema/src/kinds.ts:44 (PrefPaint)                  |     8 |     3 | medium   |
| D37 | Paint defaults accept values the preferences form cannot render                                 | packages/prefs-schema/src/kinds.ts:42 (PrefPaint)                  |     8 |     4 | medium   |
| D38 | Conditions compare quantities before the field applies their bounds                             | packages/prefs-schema/src/kinds.ts:83 (quantity scalar)            |     8 |     4 | medium   |
| D39 | Switching angle units can change whether an equality condition passes                           | packages/prefs-schema/src/quantity.ts:68 (prefQuantityIn)          |     8 |     2 | medium   |
| D40 | Clamping a quantity can produce a value still above its maximum                                 | packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)        |     8 |     4 | medium   |
| D41 | Showing a quantity with a stale default unit throws                                             | packages/prefs-schema/src/quantity.ts:89 (prefQuantityShown)       |     8 |     5 | medium   |
| D42 | Quantity controls reverse their minimum and maximum in descending units                         | packages/prefs-schema/src/quantity.ts:102 (prefQuantityShown)      |     8 |     1 | low      |
| D43 | A recognized unit spelling can appear as a different unit with the same scale                   | packages/prefs-schema/src/quantity.ts:93 (prefQuantityShown)       |     9 |     4 | low      |
| D44 | A quantity leaf with an incomplete unit table passes the renderer's schema check                | packages/prefs-schema/src/kinds.ts:79 (quantity kind registration) |     9 |     2 | medium   |
| D45 | The quantity write helper can return a value that repair rejects                                | packages/prefs-schema/src/quantity.ts:112 (prefQuantityWith)       |     9 |     1 | medium   |
| D46 | The color leaf documents a canonical hex format that repair does not enforce                    | packages/prefs-schema/src/kinds.ts:25 (PrefColor)                  |    11 |     1 | low      |
| D47 | A zero unit scale can turn a normal edit into a nonfinite stored quantity                       | packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)        |    11 |     1 | medium   |
