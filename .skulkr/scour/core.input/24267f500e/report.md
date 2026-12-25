# core.input: saturation

Repeated blind reviews of the area `core.input` (31 files, 1320 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report core.input` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.43 |     0.1 |
|   3 | claude |        3 |   3 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $0.98 |    $0.35 |     1.6 |
|   4 | claude |        2 |   1 |        5 |   3 |   2 |        6.7 |    1.7 |    29.7% | $0.67 |    $0.42 |     1.7 |
|   5 | claude |        2 |   1 |        6 |   3 |   3 |        7.2 |    1.2 |    22.2% | $0.70 |    $0.46 |     2.1 |
|   6 | claude |        3 |   1 |        7 |   2 |   5 |        7.3 |    0.3 |     8.3% | $0.59 |    $0.48 |     1.8 |
|   7 | codex  |        1 |   1 |        8 |   3 |   5 |        8.8 |    0.8 |    14.8% | $0.14 |    $0.44 |     0.2 |
|   8 | codex  |        9 |   9 |       17 |  12 |   5 |       29.6 |   12.6 |    48.7% | $0.32 |    $0.23 |     1.4 |
|   9 | codex  |        8 |   4 |       21 |  12 |   9 |       28.1 |    7.1 |    33.7% | $0.32 |    $0.20 |     1.2 |
|  10 | codex  |        7 |   4 |       25 |  14 |  10 |       33.8 |    8.8 |    32.7% | $0.30 |    $0.18 |     1.3 |
|  11 | codex  |       10 |   4 |       29 |  16 |   9 |       41.9 |   12.9 |    30.6% | $0.36 |    $0.17 |     1.7 |
|  12 | codex  |        8 |   2 |       31 |  17 |   8 |       47.6 |   16.6 |    28.5% | $0.34 |    $0.17 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       23 |       49.1 |   26.1 |    30.1% |       – |
| all sources    | Chao2     |        13 |       33 |       12.0 |  148.0 |    81.8% |       – |
| codex × claude | Chapman   |         – |       31 |      181.0 |  150.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                           | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Releasing one Meta key clears held ordinary keys while the other Meta key is still down                                                                                         | packages/core/src/input/keyState.ts:148                                         |     – |     0 |      0 | low      |
| D2  | One pointer publisher's teardown clears another publisher's latest point since cleanup compares only the view ID                                                                | packages/core/src/input/usePublishPointer.ts:35                                 |     1 |     2 |      0 | medium   |
| D3  | useTestHook keeps first-render probe callbacks; rerendered replacements are never invoked by the global hook                                                                    | packages/core/src/test-hook/useTestHook.ts:12                                   |     – |     0 |      0 | low      |
| D4  | A Meta keyup releases every held non-modifier key on every platform, though the macOS keyup-swallowing it works around happens only on macOS                                    | packages/core/src/input/keyState.ts:153 (attach → onKeyUp)                      |     3 |     0 |      2 | low      |
| D5  | While any pointer is held on the element, the document-move listener publishes the positions of all other pointers too, not just the held one                                   | packages/core/src/input/usePublishPointer.ts:69 (onDocMove)                     |     3 |     0 |      2 | low      |
| D6  | After install.ts hot-reloads, a stale window.__weaselTest stops every new canvas from installing its test hook                                                                  | packages/core/src/test-hook/install.ts:24 (installTestHookIfRequested)          |     3 |     0 |      1 | low      |
| D7  | Keys that report an empty `code` all share one entry in the held-key state, so they cannot be told apart                                                                        | packages/core/src/input/keyState.ts:136 (createKeyState → attach → onKeyDown)   |     4 |     0 |      2 | low      |
| D8  | Middle-drag pan binding has no chrome-reading target, so an exclusive affordance claim bars it                                                                                  | packages/core/src/tools/builtin/hand/createDragPanContribution.ts:18 (panEntry) |     5 |     0 |      2 | medium   |
| D9  | When a Meta release is detected only through event modifier flags in reconcile, with no Meta keyup seen, keys pressed while Cmd was held are never released and stay stuck down | packages/core/src/input/keyState.ts:96 (reconcile) vs :150 (onKeyUp)            |     6 |     0 |      1 | low      |
| D10 | A single outside flag shared across pointer IDs is cleared by another pointer's move inside, so the first pointer's outside release doesn't clear its published position        | packages/core/src/input/usePublishPointer.ts:49                                 |     7 |     1 |      0 | low      |
| D11 | Element-scoped key polling can leave keys stuck down when its iframe loses focus                                                                                                | packages/core/src/input/keyState.ts:166 (createKeyState.attach)                 |     8 |     5 |      0 | medium   |
| D12 | Releasing an owned key in a text field still cancels its keyup                                                                                                                  | packages/core/src/input/keyState.ts:158 (createKeyState.attach)                 |     8 |     2 |      0 | low      |
| D13 | Captured drags leave a stale published pointer after release outside the surface                                                                                                | packages/core/src/input/usePublishPointer.ts:66 (usePublishPointer)             |     8 |     3 |      0 | medium   |
| D14 | A code-less key can stay down when its key value changes before release                                                                                                         | packages/core/src/input/keyState.ts:67 (idOf)                                   |     8 |     1 |      0 | low      |
| D15 | Same-position updates cannot transfer ownership between pointer publishers                                                                                                      | packages/core/src/input/usePublishPointer.ts:49 (usePublishPointer)             |     8 |     4 |      0 | medium   |
| D16 | Pointer cancellation inside the element leaves a touch position published                                                                                                       | packages/core/src/input/usePublishPointer.ts:78 (usePublishPointer)             |     8 |     1 |      0 | low      |
| D17 | Rotated drop-region callbacks are documented in the wrong frame                                                                                                                 | packages/core/src/layout/types.ts:178 (LayoutStrategy)                          |     8 |     3 |      0 | medium   |
| D18 | Core's entry documentation points to a function exported by Editing, not core                                                                                                   | packages/core/src/index.ts:16 (package documentation)                           |     8 |     2 |      0 | low      |
| D19 | A density listener can run indefinitely when it rearms the same query during fire                                                                                               | packages/core/src/testing/matchMedia.ts:27 (makeMatchMedia.fire)                |     8 |     1 |      0 | low      |
| D20 | Adopting a surface into a popout strands its outside-drag listener on the old document                                                                                          | packages/core/src/input/usePublishPointer.ts:95 (usePublishPointer)             |     9 |     2 |      0 | medium   |
| D21 | Internal focus changes clear held keys when the surface is in a popout                                                                                                          | packages/core/src/input/keyState.ts:172 (createKeyState)                        |     9 |     1 |      0 | medium   |
| D22 | Imperative tool activation disappears when tools have no shortcuts                                                                                                              | packages/core/src/tools/useKeybindings.ts:87 (useKeybindings)                   |     9 |     4 |      0 | medium   |
| D23 | A refused test hook installation still modifies the window                                                                                                                      | packages/core/src/test-hook/install.ts:28 (installTestHookIfRequested)          |     9 |     1 |      0 | low      |
| D24 | A keyup whose propagation is stopped never reaches the key state, leaving the raw key poll stuck down                                                                           | packages/core/src/input/keyState.ts:178 (createKeyState)                        |    10 |     1 |      0 | medium   |
| D25 | A held drag can switch from the inner publisher to the outer publisher while the pointer is off both surfaces                                                                   | packages/core/src/input/usePublishPointer.ts:88 (usePublishPointer)             |    10 |     1 |      0 | medium   |
| D26 | A synchronous pointer subscriber that writes during a publish can make the publisher clear another writer's position                                                            | packages/core/src/input/usePublishPointer.ts:50 (usePublishPointer)             |    10 |     1 |      0 | low      |
| D27 | Disposing an older probe registration can delete the newer registration that replaced it                                                                                        | packages/core/src/test-hook/createTestHook.ts:29 (createTestHook)               |    10 |     3 |      0 | low      |
| D28 | A sibling surface's hover can override the position published by the surface holding the drag                                                                                   | packages/core/src/input/usePublishPointer.ts:88 (usePublishPointer)             |    11 |     1 |      0 | medium   |
| D29 | An element-scoped key poll clears held keys when focus moves to a slotted child                                                                                                 | packages/core/src/input/keyState.ts:170 (createKeyState)                        |    11 |     1 |      0 | low      |
| D30 | The contains fallback documentation gives the wrong boundary for a turned container                                                                                             | packages/core/src/layout/types.ts:229 (LayoutStrategy.contains)                 |    11 |     1 |      0 | low      |
| D31 | Test snapshots expose the scene's own typed-array payloads instead of copies                                                                                                    | packages/core/src/test-hook/createTestHook.ts:14 (createTestHook.getScene)      |    11 |     1 |      0 | medium   |
| D32 | A held pointer stops publishing outside the surface when the move event targets the document itself                                                                             | packages/core/src/input/usePublishPointer.ts:88 (onDocMove)                     |    12 |     1 |      0 | medium   |
| D33 | Escape can keep the default from a replaced tools takeover                                                                                                                      | packages/core/src/tools/useKeybindings.ts:64 (useKeybindings)                   |    12 |     1 |      0 | medium   |
