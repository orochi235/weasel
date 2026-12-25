# prefs-schema.status: saturation

Repeated blind reviews of the area `prefs-schema.status` (5 files, 944 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report prefs-schema.status` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   0 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.00 |     0.2 |
|   2 | codex  |       13 |  12 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.36 |    $0.03 |     2.8 |
|   3 | codex  |        8 |   2 |       17 |  11 |   6 |       23.7 |    6.7 |    30.9% | $0.32 |    $0.04 |     2.4 |
|   4 | codex  |       14 |   2 |       19 |   7 |   6 |       22.1 |    3.1 |    12.0% | $0.34 |    $0.05 |     3.1 |
|   5 | codex  |       13 |   3 |       22 |   9 |   2 |       38.2 |   16.2 |    16.2% | $0.29 |    $0.06 |     2.1 |
|   6 | codex  |        7 |   7 |       29 |  16 |   2 |       82.3 |   53.3 |    26.7% | $0.35 |    $0.06 |     1.6 |
|   7 | codex  |        7 |   3 |       32 |  15 |   6 |       48.1 |   16.1 |    20.7% | $0.37 |    $0.06 |     1.9 |
|   8 | codex  |        7 |   3 |       35 |  17 |   4 |       66.6 |   31.6 |    22.4% | $0.35 |    $0.07 |     1.5 |
|   9 | codex  |        6 |   1 |       36 |  17 |   3 |       78.8 |   42.8 |    21.1% | $0.31 |    $0.08 |     1.2 |
|  10 | codex  |        6 |   1 |       37 |  18 |   3 |       85.6 |   48.6 |    20.9% | $0.35 |    $0.08 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       29.4 |   14.4 |    25.8% |       – |
| all sources | Chao2     |        16 |       37 |       10.0 |   50.6 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                                               | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unit places above 100 make toDisplay call toFixed with an out-of-range argument and throw RangeError                                       | packages/prefs-schema/src/unit.ts:110 (toDisplay)                                                                                   |     1 |     3 | medium   |
| D2  | A custom suffix colliding with a system unit's suffix is remapped to that unit's factor, so a round trip reads back at the wrong magnitude | packages/prefs-schema/src/unit.ts:148                                                                                               |     1 |     4 | medium   |
| D3  | An owner's switch inside a section is never spared, so the owner can never be turned back on                                               | packages/prefs-schema/src/status.ts:136 (leafWalk members → section)                                                                |     3 |     3 | medium   |
| D4  | A switch inside a collection entry leaves the whole collection enabled                                                                     | packages/prefs-schema/src/status.ts:111 (leafWalk.inside)                                                                           |     2 |     3 | medium   |
| D5  | An inner enable condition is lost when two switches pass through the same object                                                           | packages/prefs-schema/src/statusAt.ts:81 (prefSwitchOf)                                                                             |     2 |     2 | medium   |
| D6  | Empty groups and sections leave marks after being pruned                                                                                   | packages/prefs-schema/src/status.ts:164 (leafWalk.section)                                                                          |     2 |     4 | low      |
| D7  | A disabled field in one union variant disables its namesake in other collection entries                                                    | packages/prefs-schema/src/status.ts:120 (leafWalk.inside)                                                                           |     2 |     4 | medium   |
| D8  | Short decimal affine conversions retain cancellation error                                                                                 | packages/prefs-schema/src/unit.ts:86 (storedOf)                                                                                     |     2 |     4 | low      |
| D9  | The fixture skips object fields grouped under a section                                                                                    | packages/prefs-schema/src/testing/pbt.fixture.ts:198 (fieldsAdmit)                                                                  |     2 |     3 | low      |
| D10 | The fixture throws on valid number leaves with large one-sided bounds                                                                      | packages/prefs-schema/src/testing/pbt.fixture.ts:209 (valueOf)                                                                      |     2 |     3 | low      |
| D11 | The fixture's list equality can miss lost entries                                                                                          | packages/prefs-schema/src/testing/pbt.fixture.ts:250 (sameValue)                                                                    |     2 |     1 | low      |
| D12 | Section status paths collide with legal value paths                                                                                        | packages/prefs-schema/src/statusAt.ts:31 (prefSectionPath)                                                                          |     2 |     3 | low      |
| D13 | Point status misreads map entries whose keys contain dots                                                                                  | packages/prefs-schema/src/statusAt.ts:164 (statusInside)                                                                            |     2 |     1 | low      |
| D14 | The string fixture generates and admits values above the leaf's length limit                                                               | packages/prefs-schema/src/testing/pbt.fixture.ts:170 (admits)                                                                       |     2 |     1 | low      |
| D15 | Variant status selection reads a dotted tag differently from the union picker                                                              | packages/prefs-schema/src/statusAt.ts:117 (prefHeldVariants)                                                                        |     2 |     3 | low      |
| D16 | Sparing a switch inside a list or map also enables unrelated fields.                                                                       | packages/prefs-schema/src/statusAt.ts:167 (statusInside)                                                                            |     3 |     1 | medium   |
| D17 | Enable conditions on a union variant's object are never applied to its fields.                                                             | packages/prefs-schema/src/status.ts:124 (leafWalk.inside)                                                                           |     3 |     2 | medium   |
| D18 | A status lookup can return status from a union variant the value does not hold.                                                            | packages/prefs-schema/src/statusAt.ts:171 (statusInside)                                                                            |     4 |     1 | medium   |
| D19 | An alias of an alias ignores a disabled intermediate row.                                                                                  | packages/prefs-schema/src/statusAt.ts:201 (prefAliasStatus)                                                                         |     4 |     1 | medium   |
| D20 | The drawing pass disables a list item's root-relative switch.                                                                              | packages/prefs-schema/src/status.ts:112 (inside)                                                                                    |     5 |     1 | medium   |
| D21 | An overlapping section path can mask the status of a longer declared path.                                                                 | packages/prefs-schema/src/statusAt.ts:145 (statusMatching)                                                                          |     5 |     1 | low      |
| D22 | Resolving a class-based function unit drops its conversion methods.                                                                        | packages/prefs-schema/src/unit.ts:98 (resolvePrefUnit)                                                                              |     5 |     1 | low      |
| D23 | An enable switch under a nested group is disabled by its own condition                                                                     | packages/prefs-schema/src/status.ts:275 (group)                                                                                     |     6 |     4 | medium   |
| D24 | Point lookup at a wildcard union entry uses a single variant's restriction                                                                 | packages/prefs-schema/src/statusAt.ts:212 (ownerInside)                                                                             |     6 |     5 | medium   |
| D25 | Shared nested-list fields lose root restrictions that vary by outer entry variant                                                          | packages/prefs-schema/src/status.ts:322 (applyPrefEntryConditions)                                                                  |     6 |     2 | medium   |
| D26 | keepHidden drops empty hidden groups and sections                                                                                          | packages/prefs-schema/src/status.ts:217 (section)                                                                                   |     6 |     1 | low      |
| D27 | Display conversion and formatting disagree at ordinary decimal ties                                                                        | packages/prefs-schema/src/unit.ts:145 (resolvePrefUnit)                                                                             |     6 |     5 | medium   |
| D28 | Object-literal unit methods lose their receiver during formatting                                                                          | packages/prefs-schema/src/unit.ts:117 (methodOf)                                                                                    |     6 |     4 | medium   |
| D29 | The property-test helpers disagree with the supported representation of dotted union tags                                                  | packages/prefs-schema/src/testing/pbt.fixture.ts:239 (valueOf)                                                                      |     6 |     4 | low      |
| D30 | A map wildcard can be consumed as part of a key when looking up a field absent from the schema                                             | packages/prefs-schema/src/statusAt.ts:204 (ownerInside)                                                                             |     7 |     1 | low      |
| D31 | List status lookup treats an array property as an entry                                                                                    | packages/prefs-schema/src/statusAt.ts:203 (ownerInside)                                                                             |     7 |     1 | low      |
| D32 | The fixture skips validation and generates flat keys for dotted object fields                                                              | packages/prefs-schema/src/testing/pbt.fixture.ts:204 (fieldsAdmit), packages/prefs-schema/src/testing/pbt.fixture.ts:250 (fieldsOf) |     7 |     1 | low      |
| D33 | A union tag inherits the disability it is supposed to lift                                                                                 | packages/prefs-schema/src/statusAt.ts:212 (ownerInside)                                                                             |     8 |     1 | medium   |
| D34 | A hidden variant field disappears from the agreement check                                                                                 | packages/prefs-schema/src/status.ts:123 (leaf)                                                                                      |     8 |     1 | low      |
| D35 | A dotted map key loses its switch exception in the schema pass                                                                             | packages/prefs-schema/src/statusAt.ts:84 (pathReads)                                                                                |     8 |     1 | medium   |
| D36 | Entry conditions drop an alias target's status inside a selected variant                                                                   | packages/prefs-schema/src/status.ts:322 (applyPrefEntryConditions)                                                                  |     9 |     1 | medium   |
| D37 | Point lookup gives the first variant sole control of a shared field's status when the judge names no variant                               | packages/prefs-schema/src/statusAt.ts:217 (ownerInside)                                                                             |    10 |     1 | medium   |
