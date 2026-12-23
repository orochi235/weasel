# routing.interactions.actions.invoke: saturation

Repeated blind reviews of the area `routing.interactions.actions.invoke` (19 files, 2052 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report routing.interactions.actions.invoke` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.35 |    $0.03 |     2.3 |
|   3 | codex  |       12 |   3 |       16 |   7 |   8 |       18.0 |    2.0 |    12.6% | $0.38 |    $0.05 |     2.5 |
|   4 | codex  |       11 |   2 |       18 |   7 |   4 |       22.6 |    4.6 |    13.7% | $0.36 |    $0.06 |     2.1 |
|   5 | codex  |       11 |   1 |       19 |   7 |   2 |       28.8 |    9.8 |    12.8% | $0.30 |    $0.07 |     2.1 |
|   6 | codex  |        1 |   1 |       20 |   8 |   2 |       33.3 |   13.3 |    14.8% | $0.16 |    $0.08 |     0.1 |
|   7 | codex  |        7 |   6 |       26 |  13 |   3 |       50.1 |   24.1 |    21.6% | $0.51 |    $0.08 |     2.8 |
|   8 | codex  |        9 |   4 |       30 |  13 |   6 |       42.3 |   12.3 |    17.7% | $0.40 |    $0.08 |     1.9 |
|   9 | codex  |        8 |   3 |       33 |  14 |   5 |       50.4 |   17.4 |    17.6% | $0.47 |    $0.09 |     2.2 |
|  10 | codex  |        5 |   0 |       33 |  14 |   2 |       77.1 |   44.1 |    17.4% | $0.46 |    $0.10 |     2.2 |
|  11 | codex  |        5 |   3 |       36 |  17 |   2 |      101.7 |   65.7 |    20.0% | $0.46 |    $0.11 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       17 |       54.5 |   37.5 |    27.4% |       – |
| all sources | Chao2     |        26 |       46 |       11.0 |  108.3 |    27.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An ongoing control can send input or commit to its previous actions registry after a scope change.                                                            | packages/routing/src/interactions/actions/useOngoingAction.ts:61                                       |     1 |     4 | medium   |
| D2  | A gesture can claim another command's undo entry                                                                                                              | packages/routing/src/interactions/actions/lastOperation.ts:292 (LastOperationKeeper.ongoing)           |     2 |     1 | medium   |
| D3  | A handle-reported nested param can erase sibling values used by the drag                                                                                      | packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)           |     2 |     3 | medium   |
| D4  | A role can be held at press on its old key but blocked on its replacement                                                                                     | packages/routing/src/interactions/actions/modifierRoles.ts:73 (withRoleMods)                           |     2 |     2 | low      |
| D5  | An empty nested yoke shadows a mounted canvas                                                                                                                 | packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)                            |     2 |     4 | medium   |
| D6  | An adjustment to a no-op leaves the superseded operation available to Redo                                                                                    | packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)            |     2 |     4 | medium   |
| D7  | A UI edit's old starting params can override the values used for its final update                                                                             | packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)           |     2 |     4 | medium   |
| D8  | A location-gated gesture can commit but cannot be adjusted                                                                                                    | packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing)           |     2 |     4 | medium   |
| D9  | A nested form group loses fields added by a tuning                                                                                                            | packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)                                   |     2 |     4 | medium   |
| D10 | Reusing a defaults object in a later scope silently drops that scope's override                                                                               | packages/routing/src/interactions/actions/tuning.ts:72 (wrapInvoker)                                   |     2 |     4 | medium   |
| D11 | Invoker tuning can revive nested defaults that paramsOf replaced                                                                                              | packages/routing/src/interactions/actions/tuning.ts:76 (wrapInvoker)                                   |     2 |     2 | medium   |
| D12 | Adjusting an operation after a document switch can edit both documents                                                                                        | packages/routing/src/interactions/actions/lastOperation.ts:199 (LastOperationKeeper.adjust)            |     2 |     3 | high     |
| D13 | Rebinding to mod can override an explicitly forbidden platform modifier                                                                                       | packages/routing/src/interactions/actions/modifierRoles.ts:75 (withRoleMods)                           |     2 |     3 | medium   |
| D14 | The last-operation panel remains active after its journal is suspended.                                                                                       | packages/routing/src/interactions/actions/lastOperation.ts:338 (LastOperationKeeper.hold)              |     3 |     1 | low      |
| D15 | A cyclic object in shortcut parameters crashes command registration.                                                                                          | packages/routing/src/interactions/actions/useCommand.ts:130 (live)                                     |     3 |     1 | low      |
| D16 | A tuning keeper exception after committing leaves the last-operation panel stale.                                                                             | packages/routing/src/interactions/actions/lastOperation.ts:240 (LastOperationKeeper.adjust)            |     3 |     1 | low      |
| D17 | Adjusting the last operation creates spurious branches in branching history.                                                                                  | packages/routing/src/interactions/actions/lastOperation.ts:212 (LastOperationKeeper.adjust)            |     4 |     1 | low      |
| D18 | Changing tools dismisses the last operation of a UI-driven edit.                                                                                              | packages/routing/src/interactions/actions/lastOperation.ts:331 (LastOperationKeeper.ongoing)           |     4 |     1 | low      |
| D19 | Adding a tab or section form drops its declared presentation mode                                                                                             | packages/routing/src/interactions/actions/tunedForm.ts:26 (formWith)                                   |     5 |     1 | low      |
| D20 | A merged tuning form loses the added form's name when the action's own form has no name                                                                       | packages/routing/src/interactions/actions/tunedForm.ts:27 (formWith)                                   |     – |     0 | low      |
| D21 | The last-operation wrapper seals history after an ongoing action's start instead of before, so an edit made in start coalesces with the gesture's later stops | packages/routing/src/interactions/actions/lastOperation.ts:283 (LastOperationKeeper.ongoing)           |     – |     0 | low      |
| D22 | withRoleMods widens a binding for a role whose old keys only an earlier role's widening admitted                                                              | packages/routing/src/interactions/actions/modifierRoles.ts:72 (withRoleMods)                           |     – |     0 | low      |
| D23 | pushOwner's release removes the newest copy of a value pushed twice, reordering the stack                                                                     | packages/routing/src/interactions/actions/scopeNode.ts:123 (pushOwner)                                 |     – |     0 | medium   |
| D24 | After an id change, drive sends the new action's input to the previous action's open control                                                                  | packages/routing/src/interactions/actions/useOngoingAction.ts:56 (drive)                               |     – |     0 | medium   |
| D25 | Adjusting an immediate last operation replays raw given params, so the current tuning changes params the form doesn't show                                    | packages/routing/src/interactions/actions/lastOperation.ts:275 (LastOperationKeeper.wrap)              |     – |     0 | medium   |
| D26 | A mixed modifier/letter held-key alias lets Ctrl/Cmd+letter start the offhand tool and blocks the browser chord                                               | packages/routing/src/interactions/actions/toolOffhand.ts:56 (heldKeySpec)                              |     – |     0 | low      |
| D27 | A tuning's params never reach ctx.params of a UI-driven ongoing action begun without params                                                                   | packages/routing/src/interactions/actions/tuning.ts:93 (wrapInvoker, ongoing start)                    |     – |     0 | low      |
| D28 | Tuned, session and binding params merge shallowly, so a nested param group loses leaves                                                                       | packages/routing/src/interactions/actions/tuning.ts:160 (tunedParams)                                  |     – |     0 | low      |
| D29 | adjust stores session params for an action whose tuning `keep`s them, so they surface once that tuning is removed                                             | packages/routing/src/interactions/actions/lastOperation.ts:259 (LastOperationKeeper.adjust → remember) |     – |     0 | low      |
| D30 | A UI ongoing edit keeps sending input and commit to its former registry when the mounted control receives another registry with the same action ID            | packages/routing/src/interactions/actions/useOngoingAction.ts:56 (useOngoingAction)                    |     6 |     3 | medium   |
| D31 | ProposedNode rejects scene fields its contract says it accepts                                                                                                | packages/routing/src/interactions/actions/proposedNode.ts:6 (ProposedNode)                             |     7 |     4 | medium   |
| D32 | Rebinding a role to Ctrl can fail on Mac when the binding names mod                                                                                           | packages/routing/src/interactions/actions/modifierRoles.ts:63 (withRoleMods)                           |     7 |     3 | medium   |
| D33 | Role rebinding overlooks a default physical key admitted through mod                                                                                          | packages/routing/src/interactions/actions/modifierRoles.ts:47 (admitted)                               |     7 |     1 | medium   |
| D34 | A keyboard operation is rechecked at the world origin during adjustment                                                                                       | packages/routing/src/interactions/actions/lastOperation.ts:286 (LastOperationKeeper.ongoing)           |     7 |     4 | medium   |
| D35 | Two command shortcuts can resolve params from the same shortcut after a rerender                                                                              | packages/routing/src/interactions/actions/useCommand.ts:146 (live)                                     |     7 |     5 | medium   |
| D36 | A UI update loses the action's declared params type                                                                                                           | packages/routing/src/interactions/actions/invoker.ts:251 (OngoingHandle.onMove)                        |     7 |     1 | low      |
| D37 | A replacement action registered under the same id can authorize replay of its predecessor's operation                                                         | packages/routing/src/interactions/actions/scopeOperationHost.ts:47 (createScopeOperationHost)          |     8 |     3 | medium   |
| D38 | Removing a canvas can send keys and toolbar commands to different canvases                                                                                    | packages/routing/src/interactions/actions/scopeNode.ts:71 (ScopeNode.leaf)                             |     8 |     1 | medium   |
| D39 | A gesture's last-operation panel can capture the next run's settings instead of its own                                                                       | packages/routing/src/interactions/actions/lastOperation.ts:302 (LastOperationKeeper.ongoing)           |     8 |     3 | medium   |
| D40 | Tuning a preview calls it without its method receiver, so a preview that uses `this` loses it                                                                 | packages/routing/src/interactions/actions/tuning.ts:149 (wrapParams)                                   |     8 |     1 | low      |
| D41 | An edit evicted from history immediately still opens the last-operation panel                                                                                 | packages/routing/src/interactions/actions/lastOperationStack.ts:28 (watchEntry)                        |     9 |     1 | low      |
| D42 | Registry gates are checked against an untuned location while the action receives the tuned location                                                           | packages/routing/src/interactions/actions/scopeOperationHost.ts:31 (enabledFor)                        |     9 |     1 | medium   |
| D43 | A wheel edit made during a gesture can prevent that gesture's own last operation from being kept                                                              | packages/routing/src/interactions/actions/lastOperation.ts:317 (LastOperationKeeper.ongoing)           |     9 |     1 | low      |
| D44 | When the rerun during an adjustment fails, the original edit is left undone                                                                                   | packages/routing/src/interactions/actions/lastOperation.ts:171 (LastOperationKeeper.adjust)            |    11 |     1 | medium   |
| D45 | Activating an outer canvas leaves root commands pointed at its nested canvas                                                                                  | packages/routing/src/interactions/actions/scopeNode.ts:54 (ScopeNode.activate)                         |    11 |     1 | medium   |
| D46 | The ongoing action context docs state the wrong dependency contract for controls                                                                              | packages/routing/src/interactions/actions/invoker.ts:115 (InvocationCtx.deps)                          |    11 |     1 | low      |
