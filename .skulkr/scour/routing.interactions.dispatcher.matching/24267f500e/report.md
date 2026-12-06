# routing.interactions.dispatcher.matching: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher.matching` (16 files, 2067 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (11.8%). The next defect should cost about $0.15. `skulkr scour report routing.interactions.dispatcher.matching` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       15 |  14 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.36 |    $0.02 |     2.4 |
|   3 | codex  |       17 |   4 |       19 |   5 |  14 |       19.6 |    0.6 |     4.0% | $0.42 |    $0.04 |     2.7 |
|   4 | codex  |       16 |   2 |       21 |   5 |   4 |       23.3 |    2.3 |     6.7% | $0.39 |    $0.06 |     2.6 |
|   5 | codex  |       17 |   5 |       26 |   8 |   5 |       31.1 |    5.1 |     9.2% | $0.42 |    $0.06 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        36 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       26 |       31.3 |    5.3 |     9.7% |       – |
| all sources | Chao2     |        42 |       26 |        5.0 |    6.2 |    11.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                             | where                                                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Auto-commit gives the outgoing UI action the incoming action’s dependencies.                       | packages/routing/src/interactions/dispatcher/uiOngoing.ts:85                                      |     1 |     4 | medium   |
| D2  | Reentrant UI starts orphan a live handle for the same action                                       | packages/routing/src/interactions/dispatcher/uiOngoing.ts:108 (begin)                             |     2 |     4 | medium   |
| D3  | A UI start can survive cancellation during the prior handle's commit                               | packages/routing/src/interactions/dispatcher/uiOngoing.ts:85 (begin)                              |     2 |     2 | medium   |
| D4  | An ineligible keymap binding can reserve a press and suppress a working drag                       | packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)                        |     2 |     4 | medium   |
| D5  | A synchronous handle subscription can leave a listener and engaged owner behind after cancellation | packages/routing/src/interactions/dispatcher/inFlightGestures.ts:72 (open)                        |     2 |     4 | medium   |
| D6  | A click-only keymap can block middle-button panning                                                | packages/routing/src/interactions/dispatcher/keymapRoute.ts:115 (routeThroughKeymap)              |     2 |     4 | medium   |
| D7  | Double-click keymap reservation tests the single-click body                                        | packages/routing/src/interactions/dispatcher/keymapRoute.ts:122 (routeThroughKeymap)              |     2 |     4 | medium   |
| D8  | Prediction chooses a carry action that cannot run at the current stage                             | packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)                                   |     2 |     4 | medium   |
| D9  | Prediction says an ongoing eager-press binding fires when dispatch stops as misbound               | packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)                                   |     2 |     2 | low      |
| D10 | A keyboard-disabled dispatcher can retain a scope's key lease                                      | packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:135 (useDispatcherIn)       |     2 |     3 | medium   |
| D11 | Immediate drop actions lose the client coordinates carried by the event                            | packages/routing/src/interactions/dispatcher/inputFacts.ts:174 (carried)                          |     2 |     3 | medium   |
| D12 | A keymap-only match can emit a dead-claim warning for an affordance that handles the press         | packages/routing/src/interactions/dispatcher/matcher.ts:237 (matchSortedWithBarred)               |     2 |     1 | low      |
| D13 | Dead-claim diagnostics permanently retain dynamic affordance owner IDs                             | packages/routing/src/interactions/dispatcher/matcher.ts:127 (reportDeadClaim)                     |     2 |     3 | low      |
| D14 | Missing-action diagnostics permanently retain dynamic action IDs                                   | packages/routing/src/interactions/dispatcher/walk.ts:198 (reportUnregistered)                     |     2 |     4 | low      |
| D15 | UI-driven handles ignore their action's active cursor                                              | packages/routing/src/interactions/dispatcher/uiOngoing.ts:107 (begin)                             |     2 |     4 | low      |
| D16 | Replacing the canvas element leaves listeners on the old element.                                  | packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)       |     3 |     3 | medium   |
| D17 | A declined binding variant blocks a runnable variant of the same action.                           | packages/routing/src/interactions/dispatcher/walk.ts:160 (walk)                                   |     3 |     2 | medium   |
| D18 | An unsubscribe exception aborts cancellation before handles can end.                               | packages/routing/src/interactions/dispatcher/inFlightGestures.ts:62 (forget)                      |     3 |     1 | low      |
| D19 | Replacing the view resolver leaves redraw watching the previous view set.                          | packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:205 (useDispatchersChanged) |     3 |     2 | medium   |
| D20 | A keymap can run an over-only binding on a surface that does not hold the keys.                    | packages/routing/src/interactions/dispatcher/keymapRoute.ts:70 (routeThroughKeymap)               |     4 |     1 | medium   |
| D21 | A teardown that explicitly preserves UI handles cancels a UI start.                                | packages/routing/src/interactions/dispatcher/uiOngoing.ts:100 (begin)                             |     4 |     2 | low      |
| D22 | Prediction stops at an invalid hover binding that live dispatch skips.                             | packages/routing/src/interactions/dispatcher/predict.ts:47 (routed)                               |     5 |     1 | low      |
| D23 | Canceling an in-flight drag by hand-off publishes a live trail at onEnd.                           | packages/routing/src/interactions/dispatcher/invocationCtx.ts:73 (pumpDrag)                       |     5 |     1 | low      |
| D24 | An unbound long-press closes the keymap before its bound context-menu fallback can run.            | packages/routing/src/interactions/dispatcher/keymapRoute.ts:123 (routeThroughKeymap)              |     5 |     1 | medium   |
| D25 | The keymap can consume Escape without performing either Escape operation.                          | packages/routing/src/interactions/dispatcher/keymapRoute.ts:83 (routeThroughKeymap)               |     5 |     1 | low      |
| D26 | A throwing handle subscription leaves an ongoing action partially registered.                      | packages/routing/src/interactions/dispatcher/inFlightGestures.ts:73 (open)                        |     5 |     1 | medium   |
