# prefs-kernel_2: saturation

Repeated blind reviews of the area `prefs-kernel_2` (7 files, 964 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D34 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr ledger report prefs-kernel_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.40 |    $0.06 |     2.1 |
|   2 | codex  |        4 |   2 |        9 |   7 |   2 |       15.1 |    6.1 |    40.5% | $0.48 |    $0.10 |     2.9 |
|   3 | codex  |        6 |   3 |       12 |   8 |   3 |       19.1 |    7.1 |    34.2% | $0.38 |    $0.11 |     2.4 |
|   4 | codex  |        5 |   1 |       13 |   7 |   4 |       17.6 |    4.6 |    23.0% | $0.47 |    $0.13 |     3.4 |
|   5 | codex  |        6 |   2 |       15 |   9 |   2 |       31.2 |   16.2 |    28.9% | $0.41 |    $0.14 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        12 |       35 |       68.7 |   33.7 |    31.2% |       – |
| all sources | Chao2     |        12 |       35 |        5.0 |   33.7 |    31.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                          | where                                                                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A condition treats any scope-shaped value as a split value, even on a leaf with no scopes       | packages/prefs-schema/src/judge.ts:150 (shownValue)                                                                         |     – |     0 | low      |
| D2  | A condition reads a cleared clearable number as its default, while the form shows it empty      | packages/prefs-schema/src/judge.ts:164 (unsetValue)                                                                         |     – |     0 | medium   |
| D3  | Conditions descending into a custom-rendered list or map can throw                              | packages/prefs-schema/src/holding.ts:70 (insideLeaf)                                                                        |     – |     0 | medium   |
| D4  | A text-only overlay row can shadow a real setting                                               | packages/prefs-schema/src/holding.ts:110 (prefSchemaHolding)                                                                |     – |     0 | medium   |
| D5  | Conditions fill in fields for scalar values whose controls show blank                           | packages/prefs-schema/src/judge.ts:135 (fieldValue)                                                                         |     – |     0 | medium   |
| D6  | A fallback schema's split value ignores an overlay selector                                     | packages/prefs-schema/src/judge.ts:94 (prefReader)                                                                          |     – |     0 | medium   |
| D7  | Dots in user-entered map keys make their values unreadable to conditions                        | packages/prefs-schema/src/judge.ts:147 (entryAt)                                                                            |     – |     0 | medium   |
| D8  | A missing collection entry can satisfy a condition through its encoder                          | packages/prefs-schema/src/judge.ts:150 (entryAt)                                                                            |     – |     0 | medium   |
| D9  | A collection with no schema for an entry field blocks condition lookup in the over schema.      | packages/prefs-schema/src/holding.ts:72 (insideLeaf)                                                                        |     – |     0 | medium   |
| D10 | Condition decoding loses sibling fields when an object field is lifted from a scalar.           | packages/prefs-schema/src/judge.ts:100 (prefReader)                                                                         |     – |     0 | medium   |
| D11 | Condition reads ignore list length limits.                                                      | packages/prefs-schema/src/judge.ts:129 (fieldValue)                                                                         |     – |     0 | medium   |
| D12 | A condition can receive a scope record instead of the numeric value of a nested field.          | packages/prefs-schema/src/judge.ts:141 (fieldValue)                                                                         |     – |     0 | medium   |
| D13 | An invalid union tag prevents the condition reader from falling back to the default variant.    | packages/prefs-schema/src/judge.ts:132 (fieldValue)                                                                         |     – |     0 | medium   |
| D14 | Layered condition decoding can select a different union variant than the value reader.          | packages/prefs-schema/src/judge.ts:94 (prefReader)                                                                          |     – |     0 | medium   |
| D15 | A shorter declared path hides a more specific compound declaration.                             | packages/prefs-schema/src/holding.ts:43 (amongFields)                                                                       |     – |     0 | low      |
| D16 | A form reader ignores the selected branch of a stored scope after the preference is redeclared. | packages/prefs-schema/src/judge.ts:158 (shownValue)                                                                         |     – |     0 | medium   |
| D17 | An inherited field's encoder receives the overlay object's defaults.                            | packages/prefs-schema/src/judge.ts:56 (prefJudge)                                                                           |     – |     0 | medium   |
| D18 | A root-path condition into a list or map entry compares the stored form, not the shown one      | packages/prefs-schema/src/holding.ts:68 (insideLeaf)                                                                        |     – |     0 | low      |
| D19 | Dotted keys in scalar maps have no schema leaf at their entry path                              | packages/prefs-schema/src/holding.ts:108 (prefEntrySplit)                                                                   |     – |     0 | medium   |
| D20 | Encoded auto values disappear from conditions on unset fields                                   | packages/prefs-schema/src/judge.ts:181 (shownValue)                                                                         |     – |     0 | medium   |
| D21 | Dotted union tags prevent variant-specific field decoding                                       | packages/prefs-schema/src/holding.ts:80 (insideLeaf)                                                                        |     – |     0 | medium   |
| D22 | A decreasing reciprocal unit leaves a lone bound on the wrong end                               | packages/prefs-schema/src/helpers.ts:59 (decreasing)                                                                        |     – |     0 | medium   |
| D23 | Inward display rounding can produce a bound outside the stored range                            | packages/prefs-schema/src/helpers.ts:86 (shownBound)                                                                        |     – |     0 | low      |
| D24 | An empty root group key makes two preferences share one path                                    | packages/prefs-schema/src/helpers.ts:225 (prefLeaves)                                                                       |     – |     0 | low      |
| D25 | Nesting overlapping paths mutates the caller's input values                                     | packages/prefs-schema/src/helpers.ts:256 (nestPrefValues)                                                                   |     – |     0 | medium   |
| D26 | An unresolved alias cannot be found by its displayed name                                       | packages/prefs-schema/src/helpers.ts:297 (filterPrefSubtree)                                                                |     – |     0 | low      |
| D27 | A large linear unit offset changes the displayed step                                           | packages/prefs-schema/src/helpers.ts:39 (prefDisplayBounds)                                                                 |     – |     0 | medium   |
| D28 | Section members with the same key silently share one value path                                 | packages/prefs-schema/src/helpers.ts:128 (prefSectionLeaves)                                                                |     – |     0 | medium   |
| D29 | Flattening values emits entries for leaves that cannot hold a value                             | packages/prefs-schema/src/helpers.ts:316 (flattenPrefValues)                                                                |     – |     0 | low      |
| D30 | A nested update turns an existing list value into a plain object                                | packages/prefs-schema/src/helpers.ts:288 (writeAt)                                                                          |     – |     0 | medium   |
| D31 | Rounded display bounds can drop a valid endpoint after subtracting a unit offset                | packages/prefs-schema/src/helpers.ts:85 (shownBound)                                                                        |     – |     0 | medium   |
| D32 | A decreasing logarithmic unit can put a single maximum on the wrong end                         | packages/prefs-schema/src/helpers.ts:60 (decreasing)                                                                        |     – |     0 | medium   |
| D33 | Pruned subtrees still promise all of their original keys in their return type                   | packages/prefs-schema/src/helpers.ts:220 (visiblePrefSubtree), packages/prefs-schema/src/helpers.ts:339 (filterPrefSubtree) |     – |     0 | medium   |
| D34 | Map reads skip intermediate keys that hold the requested field                                  | packages/prefs-kernel/src/holding.ts:110 (prefEntrySplits)                                                                  |     1 |     5 | medium   |
| D35 | A map key ending in a dot creates a phantom path step                                           | packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)                                                                    |     1 |     3 | low      |
| D36 | An omitted stored scope member skips the split default                                          | packages/prefs-kernel/src/judge.ts:216 (scopedValue)                                                                        |     1 |     2 | medium   |
| D37 | The judge can decode a value with a field from a different map entry                            | packages/prefs-kernel/src/holding.ts:94 (insideLeaf)                                                                        |     1 |     4 | medium   |
| D38 | An encoded field can make a condition true inside an object drawn blank                         | packages/prefs-kernel/src/judge.ts:170 (fieldValue)                                                                         |     1 |     1 | medium   |
| D39 | A proposed scope split by its own selector hangs preference reads                               | packages/prefs-kernel/src/judge.ts:213 (scopedValue)                                                                        |     1 |     1 | high     |
| D40 | Status and conditions can resolve the same map path to different fields                         | packages/prefs-kernel/src/holding.ts:137 (prefEntrySplit)                                                                   |     1 |     1 | medium   |
| D41 | Conditions see the untrimmed string even when the control trims it                              | packages/prefs-kernel/src/judge.ts:196 (shownValue)                                                                         |     2 |     1 | medium   |
| D42 | A nested union can change the tag read for its enclosing union                                  | packages/prefs-kernel/src/judge.ts:166 (fieldValue)                                                                         |     2 |     1 | low      |
| D43 | A literal map key ending in a backslash cannot address an entry field                           | packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)                                                                    |     3 |     3 | low      |
| D44 | Reading a list's length treats it as an element                                                 | packages/prefs-kernel/src/judge.ts:183 (entryAt)                                                                            |     3 |     1 | low      |
| D45 | A missing auto scope member falls back to the pinned default                                    | packages/prefs-kernel/src/judge.ts:193 (shownValue)                                                                         |     3 |     2 | medium   |
| D46 | A map drawn by a custom renderer cannot read a dotted entry key in conditions                   | packages/prefs-kernel/src/judge.ts:180 (entryAt)                                                                            |     4 |     1 | medium   |
| D47 | Dotted field keys can collide with section status paths                                         | packages/prefs-kernel/src/helpers.ts:58 (refuseSectionMark)                                                                 |     5 |     1 | low      |
| D48 | Entry conditions decode a displayed default as stored data with a plain reader                  | packages/prefs-kernel/src/judge.ts:194 (shownValue)                                                                         |     5 |     1 | medium   |
