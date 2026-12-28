# routing.interactions.dispatcher_1: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher_1` (2 files, 393 lines) at the frozen commit
`652223b240`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report routing.interactions.dispatcher_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.44 |    $0.15 |     2.3 |
|   2 | codex  |        5 |   4 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.50 |    $0.13 |     2.5 |
|   3 | codex  |        4 |   2 |        9 |   7 |   1 |       16.0 |    7.0 |    51.0% | $0.38 |    $0.15 |     2.0 |
|   4 | codex  |        3 |   1 |       10 |   7 |   2 |       19.2 |    9.2 |    39.2% | $0.39 |    $0.17 |     1.9 |
|   5 | codex  |        2 |   0 |       10 |   6 |   3 |       14.8 |    4.8 |    28.2% | $0.35 |    $0.21 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        36 |        7 |       12.8 |    5.8 |    30.2% |       – |
| codex       | Chao2     |        11 |       25 |       43.8 |   18.8 |    43.6% |       – |
| all sources | Chao2     |        47 |       32 |        5.0 |   30.8 |    42.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | With the pointer channel off, the hover cursor is wiped while a button is held and stays wiped after release until the pointer moves again | packages/routing/src/interactions/dispatcher/attachInput.ts:182 (listenHover)                                                                               |     – |     0 | low      |
| D2  | `uses` ignores the dispatcher passed to it, so an explicit `on` dispatcher goes unwatched and unsubscribed while it dispatches             | packages/routing/src/interactions/dispatcher/attachInput.ts:72 (uses) / dispatchCore.ts:223 (dispatch)                                                      |     – |     0 | low      |
| D3  | One pointer leaving the canvas clears pointer-over while another pointer is still over it                                                  | packages/routing/src/interactions/dispatcher/attachInput.ts:205 (trackPointerOver)                                                                          |     – |     0 | low      |
| D4  | With keyboard: 'page', keydown is heard on the canvas's own document but keyup, blur and paste only on the global window                   | packages/routing/src/interactions/dispatcher/attachInput.ts:109 (attachInput)                                                                               |     – |     0 | low      |
| D5  | DispatchRecord.matched is not in matcher order when a claim barred some bindings                                                           | packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts:73 (buildDispatchRecord)                                                                |     – |     0 | low      |
| D6  | A hover over a nested dispatcher surface is also routed, hit-tested and given a cursor by the outer surface                                | packages/routing/src/interactions/dispatcher/attachInput.ts:178 (listenPointer pointermove), :205 (trackPointerOver); channels/pointer.ts:351 (onHoverMove) |     – |     0 | medium   |
| D7  | Rebinding the input listeners cancels ongoing handles started from the UI, not just pointer gestures                                       | packages/routing/src/interactions/dispatcher/attachInput.ts:163 (attachInput teardown)                                                                      |     – |     0 | low      |
| D8  | Teardown can strand held keys on removed view dispatchers.                                                                                 | packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)                                                                      |     – |     0 | medium   |
| D9  | Pointer capture keeps over-only key bindings active outside a surface.                                                                     | packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)                                                                   |     – |     0 | medium   |
| D10 | Removing the hover listeners can leave a hover action’s UI visible.                                                                        | packages/routing/src/interactions/dispatcher/attachInput.ts:153 (attachInput teardown)                                                                      |     – |     0 | medium   |
| D11 | Disabling ingestion on the key owner also disables its peer’s paste handler.                                                               | packages/routing/src/interactions/dispatcher/attachInput.ts:115 (attachInput)                                                                               |     – |     0 | medium   |
| D12 | A focused widget that stops a modifier key event can leave hover and drag modifier state stale.                                            | packages/routing/src/interactions/dispatcher/attachInput.ts:183 (listenPointer)                                                                             |     – |     0 | medium   |
| D13 | A keyboard-only dispatcher can leave over bindings routed to the wrong view.                                                               | packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)                                                                   |     – |     0 | medium   |
| D14 | Removing a view and tearing down input can strand an active pointer gesture.                                                               | packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)                                                                      |     – |     0 | medium   |
| D15 | With a second pointer still over the canvas, keys route to the pointer that left instead of the one still over the canvas.                 | packages/routing/src/interactions/dispatcher/attachInput.ts:295 (trackPointerOver)                                                                          |     – |     0 | low      |
| D16 | Unmounting the pinch owner blocks the enclosing dispatcher from getting the rest of the gesture changes.                                   | packages/routing/src/interactions/dispatcher/attachInput.ts:135 (attachInput teardown)                                                                      |     – |     0 | medium   |
| D17 | Modifier changes made while the window is unfocused leave the hover prediction stale.                                                      | packages/routing/src/interactions/dispatcher/attachInput.ts:93 (onWindowBlur)                                                                               |     – |     0 | medium   |
| D18 | After focus loss, a hover-only surface keeps showing the held cursor.                                                                      | packages/routing/src/interactions/dispatcher/attachInput.ts:235 (listenHover)                                                                               |     – |     0 | low      |
| D19 | Removed dispatchers stop getting repaint notifications while their gestures are still running.                                             | packages/routing/src/interactions/dispatcher/attachInput.ts:177 (trackDispatchers)                                                                          |     – |     0 | medium   |
| D20 | Dynamic views with no change subscription leave their used dispatchers in the tracked set, so the set keeps growing                        | packages/routing/src/interactions/dispatcher/attachInput.ts:182 (trackDispatchers.uses)                                                                     |     – |     0 | medium   |
| D21 | When an unrelated pointer leaves, the hover of the pointer still over the canvas is cleared                                                | packages/routing/src/interactions/dispatcher/attachInput.ts:219 (listenPointer)                                                                             |     – |     0 | low      |
| D22 | When the pointer crosses into another view, a held over-key stays routed to the old view                                                   | packages/routing/src/interactions/dispatcher/attachInput.ts:310 (trackPointerOver)                                                                          |     – |     0 | medium   |
| D23 | Releasing a button over a nested dispatcher surface restores the parent surface's hover cursor                                             | packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)                                                                               |     1 |     5 | medium   |
| D24 | Pointer capture makes over-only shortcuts use the capture target's surface rather than the one under the pointer                           | packages/routing/src/interactions/dispatcher/attachInput.ts:282 (trackPointerOver)                                                                          |     1 |     1 | medium   |
| D25 | Dispatch records erase ranking passes that leave no survivors                                                                              | packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts:63 (buildDispatchRecord)                                                                |     1 |     1 | low      |
| D26 | Rebinding the input listeners forgets that a resting pointer is over the canvas                                                            | packages/routing/src/interactions/dispatcher/attachInput.ts:268 (trackPointerOver)                                                                          |     2 |     2 | medium   |
| D27 | Adopting a mounted canvas into another document leaves its page listeners on the old document                                              | packages/routing/src/interactions/dispatcher/attachInput.ts:63 (attachInput)                                                                                |     2 |     2 | medium   |
| D28 | A key trace loses the physical key that made a binding match                                                                               | packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts:48 (buildDispatchRecord)                                                                |     2 |     1 | low      |
| D29 | A nested surface appearing under a stationary pointer leaves the outer surface's over binding active                                       | packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)                                                                          |     2 |     1 | medium   |
| D30 | A pointer entering directly over a nested surface briefly engages the parent surface's held-key over binding                               | packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)                                                                          |     3 |     1 | medium   |
| D31 | When one pointer leaves and tracking falls back to a remaining pointer, that pointer's stale modifier state is replayed                    | packages/routing/src/interactions/dispatcher/attachInput.ts:273 (trackPointerOver)                                                                          |     3 |     2 | low      |
| D32 | Releasing a captured pointer back over the canvas can leave over bindings disengaged even though the pointer is over it                    | packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)                                                                          |     4 |     1 | medium   |
