# forge.csf_2: saturation

Repeated blind reviews of the area `forge.csf_2` (8 files, 778 lines) at the frozen commit
`776bb73175`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report forge.csf_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   9 |       10 |  10 |   0 |          – |      – |        – | $0.52 |    $0.05 |     3.6 |
|   2 | codex  |        8 |   4 |       14 |  10 |   4 |       20.3 |    6.3 |    30.9% | $0.45 |    $0.07 |     2.8 |
|   3 | codex  |        7 |   3 |       17 |  12 |   2 |       41.0 |   24.0 |    41.1% | $0.44 |    $0.08 |     3.6 |
|   4 | codex  |        9 |   1 |       19 |  12 |   2 |       46.0 |   27.0 |    31.8% | $0.43 |    $0.10 |     2.9 |
|   5 | codex  |        7 |   1 |       20 |  11 |   3 |       36.1 |   16.1 |    23.6% | $0.44 |    $0.11 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       36.1 |   16.1 |    23.6% |       – |
| all sources | Chao2     |         5 |       20 |        5.0 |   16.1 |    23.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                         | where                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | Map and Set expandos are accepted as port-safe even though the port drops them                                 | packages/forge/src/csf/portSafe.ts:73 (isPortSafe)            |     – |     0 | medium   |
| D2  | Reset-all misses uncontrolled args that were previously cleared                                                | packages/forge/src/csf/shims/preview-api.ts:38 (resetArgs)    |     – |     0 | medium   |
| D3  | CSF args with literal dotted names are written as nested config                                                | packages/forge/src/csf/shims/preview-api.ts:35 (useArgs)      |     – |     0 | medium   |
| D4  | Removing a dated list item can attach the removed item's callback to its neighbor                              | packages/forge/src/csf/portSafe.ts:155 (listWithUnsent)       |     – |     0 | medium   |
| D5  | A pending local arg can mask a later update in the same patch sequence                                         | packages/forge/src/csf/shims/preview-api.ts:28 (useArgs)      |     – |     0 | medium   |
| D6  | Clearing an arg that has an explicit undefined choice bypasses the control                                     | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)      |     – |     0 | medium   |
| D7  | A cyclic record can have its uncloneable fields restored only at the root                                      | packages/forge/src/csf/portSafe.ts:126 (withUnsent)           |     – |     0 | low      |
| D8  | A port-safe useArgs update can restore a callback the story removed                                            | packages/forge/src/csf/loadCsfModule.tsx:228 (withArgs)       |     – |     0 | medium   |
| D9  | A delayed config echo can discard a newer frame-local arg update                                               | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)      |     – |     0 | medium   |
| D10 | Editing a partially portable list can attach a removed row's callback to another row                           | packages/forge/src/csf/portSafe.ts:163 (listWithUnsent)       |     – |     0 | medium   |
| D11 | Port-safe array properties disappear when a member needs partial transport                                     | packages/forge/src/csf/portSafe.ts:106 (portSafePart)         |     – |     0 | low      |
| D12 | An empty arg name writes to the entire trial config                                                            | packages/forge/src/csf/shims/preview-api.ts:9 (isConfigArg)   |     – |     0 | low      |
| D13 | An inline comment in an empty parameter list makes a render count as taking args, enabling inferred prop knobs | packages/forge/src/csf/loadCsfModule.tsx:115 (takesArgs)      |     – |     0 | low      |
| D14 | Editing a cyclic config subobject can change its self reference to the old value                               | packages/forge/src/csf/portSafe.ts:135 (withUnsent)           |     – |     0 | low      |
| D15 | Cross-realm built-ins are judged not port-safe and become local args even though the port preserves them       | packages/forge/src/csf/portSafe.ts:72 (isPortSafe)            |     – |     0 | low      |
| D16 | Editing a projected arg breaks shared object references                                                        | packages/forge/src/csf/portSafe.ts:113 (restore)              |     – |     0 | medium   |
| D17 | Appending a row can remove callbacks from existing rows                                                        | packages/forge/src/csf/portSafe.ts:156 (matchRows)            |     – |     0 | medium   |
| D18 | A list edit can discard a row's frame-only callback after another row moves                                    | packages/forge/src/csf/portSafe.ts:145 (matchRows)            |     – |     0 | medium   |
| D19 | Repeated writes of the current arg grow an unbounded pending queue                                             | packages/forge/src/csf/shims/preview-api.ts:31 (useArgs)      |     – |     0 | medium   |
| D20 | Repeated queued values can erase a later frame-local arg update                                                | packages/forge/src/csf/loadCsfModule.tsx:170 (Scoped)         |     4 |     1 | medium   |
| D21 | Resetting an object from the panel can leave its original callback missing                                     | packages/forge/src/csf/loadCsfModule.tsx:183 (Scoped)         |     – |     0 | medium   |
| D22 | A batched update back to the current value leaves stale overlay coverage                                       | packages/forge/src/csf/loadCsfModule.tsx:166 (Scoped)         |     1 |     3 | medium   |
| D23 | CSF play steps discard their reporting labels                                                                  | packages/forge/src/csf/loadCsfModule.tsx:318 (loadCsfModule)  |     – |     0 | low      |
| D24 | Editing a list row to match its neighbor transfers the neighbor's callback to the edited row                   | packages/forge/src/csf/portSafe.ts:145 (matchRows)            |     – |     0 | medium   |
| D25 | A callback kept across renders can silently lose a local arg update                                            | packages/forge/src/csf/shims/preview-api.ts:26 (useArgs)      |     1 |     5 | medium   |
| D26 | A retained reset handler can leave an arg introduced after mount in config                                     | packages/forge/src/csf/shims/preview-api.ts:49 (useArgs)      |     1 |     4 | medium   |
| D27 | A row containing only a callback becomes null in the panel's data projection                                   | packages/forge/src/csf/portSafe.ts:175 (restoring)            |     1 |     1 | low      |
| D28 | Escaping a reserved key can sever a shared reference                                                           | packages/forge/src/csf/unsentMark.ts:37 (escaped)             |     1 |     5 | medium   |
| D29 | Project-wide CSF isolation disagrees with the workshop's routing                                               | packages/forge/src/csf/loadCsfModule.tsx:314 (loadCsfModule)  |     1 |     2 | medium   |
| D30 | A typed render can receive missing props declared required                                                     | packages/forge/src/csf/types.ts:57 (CsfShared)                |     1 |     4 | medium   |
| D31 | The public decorator type rejects direct Story calls supported by the loader                                   | packages/forge/src/csf/types.ts:47 (CsfDecorator)             |     1 |     1 | low      |
| D32 | A link to edited nested array rows loses the callbacks on reload                                               | packages/forge/src/csf/portSafe.ts:113 (project)              |     1 |     1 | medium   |
| D33 | A restored Map can point back to the pre-edit argument                                                         | packages/forge/src/csf/portSafe.ts:170 (restoring)            |     1 |     3 | medium   |
| D34 | The runtime loader ignores the explicit story order honored by the indexer                                     | packages/forge/src/csf/loadCsfModule.tsx:234 (loadCsfModule)  |     2 |     1 | low      |
| D35 | A pending object replacement restores the old config against the new object                                    | packages/forge/src/csf/shims/preview-api.ts:40 (useArgs)      |     2 |     1 | medium   |
| D36 | Remounting a story resurrects callbacks removed by a cloneable replacement                                     | packages/forge/src/csf/loadCsfModule.tsx:269 (withArgs)       |     2 |     2 | medium   |
| D37 | A play step can replace the original rejection with a formatting error                                         | packages/forge/src/csf/playSteps.ts:11 (failedIn)             |     2 |     1 | low      |
| D38 | A useArgs update in an effect can keep the story rendering indefinitely                                        | packages/forge/src/csf/shims/preview-api.ts:37 (useArgs)      |     3 |     1 | medium   |
| D39 | Moving a cyclic row before its referent reconnects it to stale original data                                   | packages/forge/src/csf/portSafe.ts:170 (restoring)            |     3 |     2 | medium   |
| D40 | A live comparison can accumulate pending writes that its config writer drops                                   | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)      |     3 |     1 | medium   |
| D41 | Prop controls disappear when a parameterless render reads args through useArgs                                 | packages/forge/src/csf/loadCsfModule.tsx:249 (loadCsfModule)  |     4 |     1 | medium   |
| D42 | A no-op write from a retained useArgs callback leaves a pending echo                                           | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs/send) |     5 |     1 | low      |
