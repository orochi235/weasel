# routing.interactions.actions.invoke: saturation

Repeated blind reviews of the area `routing.interactions.actions.invoke` (15 files, 2052 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.2%). The next defect should cost about $0.15. `skulkr scour report routing.interactions.actions.invoke` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       19 |       29.2 |   10.2 |    13.1% |       – |
| all sources | Chao2     |        20 |       19 |        5.0 |   11.6 |    14.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                             | where                                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An ongoing control can send input or commit to its previous actions registry after a scope change. | packages/routing/src/interactions/actions/useOngoingAction.ts:61                             |     1 |     4 | medium   |
| D2  | A gesture can claim another command's undo entry                                                   | packages/routing/src/interactions/actions/lastOperation.ts:292 (LastOperationKeeper.ongoing) |     2 |     1 | medium   |
| D3  | A handle-reported nested param can erase sibling values used by the drag                           | packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing) |     2 |     3 | medium   |
| D4  | A role can be held at press on its old key but blocked on its replacement                          | packages/routing/src/interactions/actions/modifierRoles.ts:73 (withRoleMods)                 |     2 |     2 | low      |
| D5  | An empty nested yoke shadows a mounted canvas                                                      | packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)                  |     2 |     4 | medium   |
| D6  | An adjustment to a no-op leaves the superseded operation available to Redo                         | packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)  |     2 |     4 | medium   |
| D7  | A UI edit's old starting params can override the values used for its final update                  | packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing) |     2 |     4 | medium   |
| D8  | A location-gated gesture can commit but cannot be adjusted                                         | packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing) |     2 |     4 | medium   |
| D9  | A nested form group loses fields added by a tuning                                                 | packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)                         |     2 |     4 | medium   |
| D10 | Reusing a defaults object in a later scope silently drops that scope's override                    | packages/routing/src/interactions/actions/tuning.ts:72 (wrapInvoker)                         |     2 |     4 | medium   |
| D11 | Invoker tuning can revive nested defaults that paramsOf replaced                                   | packages/routing/src/interactions/actions/tuning.ts:76 (wrapInvoker)                         |     2 |     2 | medium   |
| D12 | Adjusting an operation after a document switch can edit both documents                             | packages/routing/src/interactions/actions/lastOperation.ts:199 (LastOperationKeeper.adjust)  |     2 |     3 | high     |
| D13 | Rebinding to mod can override an explicitly forbidden platform modifier                            | packages/routing/src/interactions/actions/modifierRoles.ts:75 (withRoleMods)                 |     2 |     3 | medium   |
| D14 | The last-operation panel remains active after its journal is suspended.                            | packages/routing/src/interactions/actions/lastOperation.ts:338 (LastOperationKeeper.hold)    |     3 |     1 | low      |
| D15 | A cyclic object in shortcut parameters crashes command registration.                               | packages/routing/src/interactions/actions/useCommand.ts:130 (live)                           |     3 |     1 | low      |
| D16 | A tuning keeper exception after committing leaves the last-operation panel stale.                  | packages/routing/src/interactions/actions/lastOperation.ts:240 (LastOperationKeeper.adjust)  |     3 |     1 | low      |
| D17 | Adjusting the last operation creates spurious branches in branching history.                       | packages/routing/src/interactions/actions/lastOperation.ts:212 (LastOperationKeeper.adjust)  |     4 |     1 | low      |
| D18 | Changing tools dismisses the last operation of a UI-driven edit.                                   | packages/routing/src/interactions/actions/lastOperation.ts:331 (LastOperationKeeper.ongoing) |     4 |     1 | low      |
| D19 | Adding a tab or section form drops its declared presentation mode                                  | packages/routing/src/interactions/actions/tunedForm.ts:26 (formWith)                         |     5 |     1 | low      |
