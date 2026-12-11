# registry: saturation

Repeated blind reviews of the area `registry` (25 files, 1390 lines) at the frozen commit
`0269be874a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.39. `skulkr scour report registry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.17 |    $0.17 |     0.1 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.95 |    $0.56 |     1.8 |
|   3 | claude |        3 |   3 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.84 |    $0.39 |     3.2 |
|   4 | claude |        1 |   0 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.70 |    $0.53 |     2.6 |
|   5 | claude |        2 |   2 |        7 |   6 |   1 |       13.0 |    6.0 |    69.2% | $0.85 |    $0.50 |     3.6 |
|   6 | codex  |        1 |   1 |        8 |   7 |   1 |       16.8 |    8.8 |    73.6% | $0.25 |    $0.47 |     0.5 |
|   7 | codex  |       17 |  14 |       22 |  19 |   2 |       99.4 |   77.4 |    70.6% | $0.50 |    $0.19 |     2.6 |
|   8 | codex  |       15 |   5 |       27 |  15 |  11 |       35.9 |    8.9 |    30.2% | $0.47 |    $0.18 |     3.1 |
|   9 | codex  |       12 |   3 |       30 |  15 |   7 |       44.3 |   14.3 |    24.9% | $0.43 |    $0.17 |     2.4 |
|  10 | codex  |       14 |   2 |       32 |  16 |   5 |       55.0 |   23.0 |    22.0% | $0.46 |    $0.18 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        10 |       32 |       10.0 |   23.0 |    22.0% |       – |
| codex × claude | Chapman   |         – |       32 |       51.5 |   19.5 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                           | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Child release called from a handback notification no-ops and marks itself done, then relean restores a hold that can later retake ownership with no release left | packages/registry/src/extensionRegistry.ts:116                                                  |     1 |     4 |      0 | medium   |
| D2  | deepEqual treats a null-prototype array as a plain object, so it compares equal to an object with matching index keys                                            | packages/registry/src/deepEqual.ts:33 (step)                                                    |     2 |     0 |      1 | low      |
| D3  | A child registry's entries() keeps a stale order when a release and re-register in the same tick turn its own copy into a lean                                   | packages/registry/src/extensionRegistry.ts:255 (register, lean branch) and :213 (entries cache) |     3 |     3 |      2 | medium   |
| D4  | The README's usage example triggers the clash warning that the library treats as a mistake                                                                       | packages/registry/README.md:20 (Usage)                                                          |     3 |     0 |      1 | low      |
| D5  | The README says `shadowed` is ordered oldest first, but it is ordered by rank first                                                                              | packages/registry/README.md:44 (Exports)                                                        |     3 |     0 |      1 | low      |
| D6  | deepEqual reads an array hole through the prototype chain, so a hole can compare equal to an inherited value                                                     | packages/registry/src/deepEqual.ts:36 (step)                                                    |     5 |     1 |      1 | low      |
| D7  | createPart makes two parts for one owner when make reads the part re-entrantly                                                                                   | packages/registry/src/part.ts:15 (createPart)                                                   |     5 |     2 |      1 | low      |
| D8  | Strict deepEqual treats an array hole as equal to an explicit undefined entry, because array indices are left out of the key-presence comparison                 | packages/registry/src/deepEqual.ts:34 (step)                                                    |     6 |     2 |      0 | medium   |
| D9  | Comparing sparse arrays takes time proportional to their length even when they hold no entries                                                                   | packages/registry/src/deepEqual.ts:35 (step)                                                    |     7 |     4 |      0 | medium   |
| D10 | Subscribing the same listener to a key repeatedly piles up cleanup closures for that one listener                                                                | packages/registry/src/emitter.ts:89 (createKeyedEmitter)                                        |     7 |     4 |      0 | medium   |
| D11 | A cached snapshot keeps removed registrants alive after clear                                                                                                    | packages/registry/src/reflectable.ts:190 (changed)                                              |     7 |     4 |      0 | medium   |
| D12 | A NaN rank stops later higher-ranked values from reaching their proper tier                                                                                      | packages/registry/src/reflectable.ts:243 (push)                                                 |     7 |     4 |      0 | low      |
| D13 | During a parent clear, a child listener can see held ids missing                                                                                                 | packages/registry/src/extensionRegistry.ts:106 (settle)                                         |     7 |     4 |      0 | medium   |
| D14 | Re-registering while a takeover is being reversed loses the new child's hold                                                                                     | packages/registry/src/extensionRegistry.ts:116 (relean)                                         |     7 |     1 |      0 | medium   |
| D15 | When a wrapped parent reacquires an id, the id keeps its obsolete order                                                                                          | packages/registry/src/extensionRegistry.ts:151 (see)                                            |     7 |     3 |      0 | low      |
| D16 | The merged entries cache keeps cleared extension values alive                                                                                                    | packages/registry/src/extensionRegistry.ts:226 (entries)                                        |     7 |     1 |      0 | medium   |
| D17 | Uppercase German queries miss labels containing sharp S                                                                                                          | packages/registry/src/match.ts:33 (foldText)                                                    |     7 |     4 |      0 | medium   |
| D18 | A delay of negative infinity runs the callback immediately                                                                                                       | packages/registry/src/after.ts:7 (after)                                                        |     7 |     1 |      0 | low      |
| D19 | One takeover calls child subscribers twice at the same version                                                                                                   | packages/registry/src/extensionRegistry.ts:238 (subscribe)                                      |     7 |     2 |      0 | low      |
| D20 | An override can move an id that stays resolved throughout, when the parent releases it                                                                           | packages/registry/src/extensionRegistry.ts:269 (register)                                       |     7 |     1 |      0 | low      |
| D21 | Sparse tags end a query before it reaches later tags                                                                                                             | packages/registry/src/match.ts:26 (matchQuery)                                                  |     7 |     1 |      0 | low      |
| D22 | On a large valid document, the mutation generator can exceed the argument limit                                                                                  | packages/registry/src/testing/hostile.fixture.ts:85 (mutated)                                   |     7 |     1 |      0 | low      |
| D23 | Array equality compares non-enumerable index properties, unlike the enumerable-only comparison used for objects                                                  | packages/registry/src/deepEqual.ts:35 (step)                                                    |     8 |     2 |      0 | medium   |
| D24 | setOwn can throw when assigning to a writable own property in an otherwise valid assignment                                                                      | packages/registry/src/setOwn.ts:4 (setOwn)                                                      |     8 |     3 |      0 | low      |
| D25 | The shadowed-registrant warning tells the user to release the wrong thing                                                                                        | packages/registry/src/reflectable.ts:145 (warn)                                                 |     8 |     1 |      0 | low      |
| D26 | hasOwnKey's type guard narrows a numeric own key to string, which does not match its real type                                                                   | packages/registry/src/getOwn.ts:9 (hasOwnKey)                                                   |     8 |     2 |      0 | low      |
| D27 | The hostile-input mutation generator can return the original value unchanged, so the test case is not actually mutated                                           | packages/registry/src/testing/hostile.fixture.ts:85 (mutated)                                   |     8 |     1 |      0 | low      |
| D28 | A parent subscriber can call get and find a child-held id missing, because the child's takeover has not run yet                                                  | packages/registry/src/extensionRegistry.ts:197 (createExtensionRegistry.get)                    |     9 |     1 |      0 | medium   |
| D29 | escapeText's documentation describes a carriage-return change that its output prevents                                                                           | packages/registry/src/xmlEscape.ts:33 (escapeText)                                              |     9 |     1 |      0 | low      |
| D30 | An earlier release can erase the order a later release reserved                                                                                                  | packages/registry/src/extensionRegistry.ts:213 (createRelease)                                  |     9 |     1 |      0 | low      |
| D31 | Formatting the clash warning can throw, which stops an otherwise valid registration                                                                              | packages/registry/src/reflectable.ts:144 (createClashWarnings.warn)                             |    10 |     1 |      0 | low      |
| D32 | A dictionary (null-prototype) prototype makes objects that inherit from it pass as plain objects                                                                 | packages/registry/src/isPlainObject.ts:7 (isPlainPrototype)                                     |    10 |     1 |      0 | low      |
