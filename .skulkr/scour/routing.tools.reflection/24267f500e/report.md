# routing.tools.reflection: saturation

Repeated blind reviews of the area `routing.tools.reflection` (13 files, 1303 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (5.3%). The next defect should cost about $0.25. `skulkr scour report routing.tools.reflection` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       24 |  24 |       24 |  24 |   0 |      162.0 |  138.0 |    92.0% | $0.33 |    $0.01 |     2.6 |
|   3 | codex  |       17 |   1 |       25 |   9 |  16 |       26.7 |    1.7 |     7.9% | $0.36 |    $0.03 |     2.3 |
|   4 | codex  |       26 |   5 |       30 |   8 |   7 |       33.4 |    3.4 |     7.5% | $0.47 |    $0.04 |     3.6 |
|   5 | codex  |       19 |   0 |       30 |   5 |   8 |       31.3 |    1.3 |     3.2% | $0.42 |    $0.05 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        30 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       30 |       31.3 |    1.3 |     3.5% |       – |
| all sources | Chao2     |        36 |       30 |        5.0 |    1.5 |     5.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A command shortcut disappears when its params match none of the action's variants                | packages/routing/src/tools/describeShortcuts.ts:154 (describeShortcuts)              |     2 |     4 | medium   |
| D2  | Held shortcuts for ongoing action variants lose their variant labels                             | packages/routing/src/tools/describeShortcuts.ts:100 (entriesOf)                      |     2 |     1 | low      |
| D3  | A tool ID accepted by defineTool can break explicit phase routes                                 | packages/routing/src/tools/defineTool.ts:14 (validateId)                             |     2 |     4 | low      |
| D4  | Disjoint MIME filters can still compete on one drop or paste                                     | packages/routing/src/tools/routing/reflection/conflictKeys.ts:100 (typesMeet)        |     2 |     4 | medium   |
| D5  | Ambient action bindings with self phases produce unreachable conflicts                           | packages/routing/src/tools/routing/reflection/conflicts.ts:237 (actionAsEntry)       |     2 |     3 | medium   |
| D6  | Conflict detection can throw on cyclic binding params                                            | packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)        |     2 |     4 | low      |
| D7  | Distinct built-in object params can suppress a real conflict                                     | packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)        |     2 |     4 | low      |
| D8  | Conflict groups can name three bindings that never share a view                                  | packages/routing/src/tools/routing/reflection/conflicts.ts:124 (findConflictsKeyed)  |     2 |     3 | medium   |
| D9  | Conflict checking reports a held-tool tie on a modifier state the tool rejects                   | packages/routing/src/tools/routing/reflection/conflicts.ts:320 (findScopedConflicts) |     2 |     4 | medium   |
| D10 | Tool-bound action rules are ignored when deciding contextual ties                                | packages/routing/src/tools/routing/reflection/conflicts.ts:117 (findConflictsKeyed)  |     2 |     4 | medium   |
| D11 | Conflict checking misses shadows introduced by a modifier-role rebind                            | packages/routing/src/tools/routing/reflection/conflicts.ts:102 (findConflictsKeyed)  |     2 |     4 | medium   |
| D12 | Cross-tier shadow warnings reverse the winner for view-scoped bindings                           | packages/routing/src/tools/routing/reflection/shadows.ts:38 (viewsMeet)              |     2 |     4 | medium   |
| D13 | A hotkey binding for the asterisk key warns that it shadows other keys                           | packages/routing/src/tools/routing/reflection/shadows.ts:51 (pressesMeet)            |     2 |     4 | low      |
| D14 | A hotkey action and tool can overlap on different target forms                                   | packages/routing/src/tools/routing/reflection/shadows.ts:32 (targetsMeet)            |     2 |     4 | medium   |
| D15 | One held-tool tie can hide an unrelated hotkey shadow                                            | packages/routing/src/tools/routing/reflection/conflicts.ts:327 (findScopedConflicts) |     2 |     4 | medium   |
| D16 | An empty phase filter generates an invalid route string                                          | packages/routing/src/tools/routing/reflection/registry.ts:183 (phaseAtomsForSpec)    |     2 |     4 | low      |
| D17 | Conflict text changes named channel phase constraints into self phases                           | packages/routing/src/tools/routing/reflection/conflicts.ts:346 (formatConflict)      |     2 |     1 | low      |
| D18 | A duplicate across both platforms can disappear during platform folding                          | packages/routing/src/tools/routing/reflection/conflicts.ts:204 (foldPlatformCopies)  |     2 |     2 | low      |
| D19 | A physical punctuation key and the character it types can tie without a warning                  | packages/routing/src/tools/routing/reflection/conflictKeys.ts:74 (argKeysOf)         |     2 |     4 | medium   |
| D20 | A yielding held tool can hide a tie won by a more recently held tool                             | packages/routing/src/tools/routing/reflection/conflicts.ts:122 (findConflictsKeyed)  |     2 |     3 | medium   |
| D21 | Tools in mutually exclusive capability sets are reported as competing                            | packages/routing/src/tools/routing/reflection/conflicts.ts:319 (findScopedConflicts) |     2 |     2 | medium   |
| D22 | Only the first shadow between two owners is reported                                             | packages/routing/src/tools/routing/reflection/shadows.ts:12 (shadowOf)               |     2 |     2 | low      |
| D23 | Reflection renders a literal asterisk key as an argumentless route                               | packages/routing/src/tools/routing/reflection/registry.ts:126 (routesForSpec)        |     2 |     2 | low      |
| D24 | An action group named other absorbs ungrouped shortcuts                                          | packages/routing/src/tools/describeShortcuts.ts:157 (describeShortcuts)              |     2 |     2 | low      |
| D25 | The shortcut sheet omits distinct keys declared in a single shortcut spec.                       | packages/routing/src/tools/describeShortcuts.ts:155 (describeShortcuts)              |     3 |     2 | medium   |
| D26 | The shortcut sheet omits tool-local activation and offhand shortcuts.                            | packages/routing/src/tools/describeShortcuts.ts:148 (describeShortcuts)              |     4 |     2 | medium   |
| D27 | Conflict text can describe a press that never reaches both bindings.                             | packages/routing/src/tools/routing/reflection/conflicts.ts:146 (addConflict)         |     4 |     2 | medium   |
| D28 | Five-finger gestures produce route strings the parser rejects.                                   | packages/routing/src/tools/routing/reflection/registry.ts:204 (routeArgsForSpec)     |     4 |     1 | low      |
| D29 | Scoped conflict checks report conflicts between claimed entries that cannot hear the same press. | packages/routing/src/tools/routing/reflection/conflicts.ts:313 (findScopedConflicts) |     4 |     1 | medium   |
| D30 | Registering a contribution in both slots produces duplicate shadow warnings.                     | packages/routing/src/tools/routing/reflection/conflicts.ts:331 (findScopedConflicts) |     4 |     1 | low      |
