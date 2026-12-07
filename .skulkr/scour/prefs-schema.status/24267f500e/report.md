# prefs-schema.status: saturation

Repeated blind reviews of the area `prefs-schema.status` (5 files, 944 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.7%). The next defect should cost about $0.12. `skulkr scour report prefs-schema.status` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.00 |     0.2 |
|   2 | codex  |       13 |  12 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.36 |    $0.03 |     2.8 |
|   3 | codex  |        8 |   3 |       17 |  11 |   6 |       23.7 |    6.7 |    30.9% | $0.32 |    $0.04 |     2.4 |
|   4 | codex  |       14 |   2 |       19 |   7 |   6 |       22.1 |    3.1 |    12.0% | $0.34 |    $0.05 |     3.1 |
|   5 | codex  |       13 |   3 |       22 |   9 |   2 |       38.2 |   16.2 |    16.2% | $0.29 |    $0.06 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       38.9 |   16.9 |    15.9% |       – |
| claude      | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        11 |       22 |        5.0 |   18.4 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Unit places above 100 make toDisplay call toFixed with an out-of-range argument and throw RangeError                                       | packages/prefs-schema/src/unit.ts:110 (toDisplay)                    |     1 |     3 | medium   |
| D2  | A custom suffix colliding with a system unit's suffix is remapped to that unit's factor, so a round trip reads back at the wrong magnitude | packages/prefs-schema/src/unit.ts:148                                |     1 |     4 | medium   |
| D3  | An owner's switch inside a section is never spared, so the owner can never be turned back on                                               | packages/prefs-schema/src/status.ts:136 (leafWalk members → section) |     3 |     3 | medium   |
| D4  | A switch inside a collection entry leaves the whole collection enabled                                                                     | packages/prefs-schema/src/status.ts:111 (leafWalk.inside)            |     2 |     3 | medium   |
| D5  | An inner enable condition is lost when two switches pass through the same object                                                           | packages/prefs-schema/src/statusAt.ts:81 (prefSwitchOf)              |     2 |     2 | medium   |
| D6  | Empty groups and sections leave marks after being pruned                                                                                   | packages/prefs-schema/src/status.ts:164 (leafWalk.section)           |     2 |     4 | low      |
| D7  | A disabled field in one union variant disables its namesake in other collection entries                                                    | packages/prefs-schema/src/status.ts:120 (leafWalk.inside)            |     2 |     4 | medium   |
| D8  | Short decimal affine conversions retain cancellation error                                                                                 | packages/prefs-schema/src/unit.ts:86 (storedOf)                      |     2 |     4 | low      |
| D9  | The fixture skips object fields grouped under a section                                                                                    | packages/prefs-schema/src/testing/pbt.fixture.ts:198 (fieldsAdmit)   |     2 |     3 | low      |
| D10 | The fixture throws on valid number leaves with large one-sided bounds                                                                      | packages/prefs-schema/src/testing/pbt.fixture.ts:209 (valueOf)       |     2 |     3 | low      |
| D11 | The fixture's list equality can miss lost entries                                                                                          | packages/prefs-schema/src/testing/pbt.fixture.ts:250 (sameValue)     |     2 |     1 | low      |
| D12 | Section status paths collide with legal value paths                                                                                        | packages/prefs-schema/src/statusAt.ts:31 (prefSectionPath)           |     2 |     3 | low      |
| D13 | Point status misreads map entries whose keys contain dots                                                                                  | packages/prefs-schema/src/statusAt.ts:164 (statusInside)             |     2 |     1 | low      |
| D14 | The string fixture generates and admits values above the leaf's length limit                                                               | packages/prefs-schema/src/testing/pbt.fixture.ts:170 (admits)        |     2 |     1 | low      |
| D15 | Variant status selection reads a dotted tag differently from the union picker                                                              | packages/prefs-schema/src/statusAt.ts:117 (prefHeldVariants)         |     2 |     3 | low      |
| D16 | Sparing a switch inside a list or map also enables unrelated fields.                                                                       | packages/prefs-schema/src/statusAt.ts:167 (statusInside)             |     3 |     1 | medium   |
| D17 | Enable conditions on a union variant's object are never applied to its fields.                                                             | packages/prefs-schema/src/status.ts:124 (leafWalk.inside)            |     3 |     2 | medium   |
| D18 | A status lookup can return status from a union variant the value does not hold.                                                            | packages/prefs-schema/src/statusAt.ts:171 (statusInside)             |     4 |     1 | medium   |
| D19 | An alias of an alias ignores a disabled intermediate row.                                                                                  | packages/prefs-schema/src/statusAt.ts:201 (prefAliasStatus)          |     4 |     1 | medium   |
| D20 | The drawing pass disables a list item's root-relative switch.                                                                              | packages/prefs-schema/src/status.ts:112 (inside)                     |     5 |     1 | medium   |
| D21 | An overlapping section path can mask the status of a longer declared path.                                                                 | packages/prefs-schema/src/statusAt.ts:145 (statusMatching)           |     5 |     1 | low      |
| D22 | Resolving a class-based function unit drops its conversion methods.                                                                        | packages/prefs-schema/src/unit.ts:98 (resolvePrefUnit)               |     5 |     1 | low      |
