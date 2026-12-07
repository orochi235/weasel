# routing.interactions.actions.bindings: saturation

Repeated blind reviews of the area `routing.interactions.actions.bindings` (21 files, 2134 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report routing.interactions.actions.bindings` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.24 |    $0.12 |     0.3 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.24 |    $0.16 |     0.1 |
|   3 | codex  |        9 |   8 |       11 |  10 |   1 |       26.0 |   15.0 |    75.8% | $0.51 |    $0.09 |     5.4 |
|   4 | codex  |       10 |   5 |       16 |  11 |   4 |       27.3 |   11.3 |    40.2% | $0.51 |    $0.09 |     2.4 |
|   5 | codex  |       11 |   3 |       19 |  10 |   5 |       27.0 |    8.0 |    24.2% | $0.61 |    $0.11 |     3.4 |
|   6 | codex  |       12 |   2 |       21 |  10 |   3 |       34.9 |   13.9 |    19.8% | $0.58 |    $0.13 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        3 |        3.9 |    0.9 |    34.7% |       – |
| codex       | Chao2     |         7 |       21 |       35.3 |   14.3 |    20.2% |       – |
| all sources | Chao2     |        21 |       22 |        6.0 |   11.9 |    19.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                             | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A variant whose params hold a nested object group never matches its binding, so its shortcut chip is missing                                    | packages/routing/src/interactions/actions/actionShortcuts.ts:97 (paramsMatch)                     |     1 |     5 | medium   |
| D2  | The last-operation host of a root or yoke node reads deps and resolves ids from that node rather than the active leaf                           | packages/routing/src/interactions/actions/ActionsProvider.tsx:122 (ActionsNode.lastOperationHost) |     – |     0 | low      |
| D3  | ownActions() ignores mutes made in ancestor scopes, so it lists an action every other read treats as absent                                     | packages/routing/src/interactions/actions/ActionsProvider.tsx:180 (ActionsNode.ownActions)        |     1 |     1 | low      |
| D4  | Wrapping a frozen ongoing handle in a proxy that substitutes its callbacks violates the proxy get invariant and throws before the callbacks run | packages/routing/src/interactions/actions/handleWith.ts:13                                        |     2 |     1 | medium   |
| D5  | Cyclic hold replacements recurse without end in the action registry lookup and overflow the stack                                               | packages/routing/src/interactions/actions/ActionsProvider.tsx:93 (ActionsNode.live)               |     3 |     2 | low      |
| D6  | Mutating the publicly exposed hotkey stack can leave a held tool stranded                                                                       | packages/routing/src/interactions/actions/activeToolContext.tsx:94 (ToolNode.snapshot)            |     3 |     4 | medium   |
| D7  | Imperative registry trigger drops the supplied view id when evaluating action gates                                                             | packages/routing/src/interactions/actions/ActionsProvider.tsx:300 (ActionsNode.registry.trigger)  |     3 |     3 | medium   |
| D8  | A held action still runs at hold end after it has been muted or replaced                                                                        | packages/routing/src/interactions/actions/holdPreview.ts:66 (holding, onEnd)                      |     3 |     3 | medium   |
| D9  | Held-key commit drops the view id that enabled the action                                                                                       | packages/routing/src/interactions/actions/holdPreview.ts:72 (holding, onEnd)                      |     3 |     4 | medium   |
| D10 | bindAction accepts params that are valid for only one of the ids it may bind                                                                    | packages/routing/src/interactions/actions/binding.ts:36 (bindAction)                              |     3 |     3 | medium   |
| D11 | Scope activation publishes the new actions before switching deps and tools, exposing an inconsistent state                                      | packages/routing/src/interactions/actions/ActionsProvider.tsx:235 (ActionsNode.activate)          |     3 |     1 | medium   |
| D12 | A standalone action and a variant can produce the same item key                                                                                 | packages/routing/src/interactions/actions/actionItems.ts:41 (actionItems)                         |     3 |     4 | medium   |
| D13 | Localized variant titles match fragments of words as if they were whole words                                                                   | packages/routing/src/interactions/actions/actionItems.ts:68 (actionItemTitle)                     |     4 |     2 | medium   |
| D14 | The set that stops duplicate warnings keeps action ids forever, even after those actions are gone                                               | packages/routing/src/interactions/actions/actionEnabled.ts:19 (warnThrew, checkEnabled)           |     4 |     2 | low      |
| D15 | Binding docs say to put params in a place the dispatcher never reads                                                                            | packages/routing/src/interactions/actions/binding.ts:54 (BoundGesture)                            |     4 |     1 | low      |
| D16 | The ranked wrapper around a custom dep registry drops the registry's prototype methods                                                          | packages/routing/src/interactions/actions/depNode.ts:113 (rankedDepRegistry)                      |     4 |     3 | medium   |
| D17 | The docs for the enabled predicate contradict how trigger calls pass a point                                                                    | packages/routing/src/interactions/actions/action.ts:147 (ActionDispatch.enabled)                  |     4 |     1 | low      |
| D18 | Labels that are canonically equivalent but encoded differently are not recognized as equal, so the item title gets a redundant action prefix    | packages/routing/src/interactions/actions/actionItems.ts:68 (actionItemTitle)                     |     5 |     1 | low      |
| D19 | Bindings that differ only in letter case are not merged, so the same shortcut chip is shown twice                                               | packages/routing/src/interactions/actions/actionShortcuts.ts:79 (bindingShortcuts)                |     5 |     1 | low      |
| D20 | The undeclared-dependency diagnostic splits the dep name into its characters and tells callers to register each one                             | packages/routing/src/interactions/actions/buildDeps.ts:39 (createActionDeps)                      |     5 |     1 | low      |
| D21 | Starting a second UI handle checks whether the action is available before the first handle has committed, so the check reads stale state        | packages/routing/src/interactions/actions/ActionsProvider.tsx:324 (ActionsNode.registry.begin)    |     6 |     1 | medium   |
| D22 | Held keys that arrive with a pointer event skip the inFields option, so they fire inside text fields                                            | packages/routing/src/interactions/actions/bindingOpts.ts:59 (BindingOptions.inFields)             |     6 |     1 | medium   |
