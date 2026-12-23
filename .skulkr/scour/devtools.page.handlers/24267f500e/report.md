# devtools.page.handlers: saturation

Repeated blind reviews of the area `devtools.page.handlers` (9 files, 759 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report devtools.page.handlers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.42 |    $0.05 |     1.9 |
|   3 | codex  |        9 |   6 |       17 |  14 |   3 |       38.8 |   21.8 |    57.6% | $0.34 |    $0.05 |     1.3 |
|   4 | codex  |        9 |   3 |       20 |  13 |   5 |       32.7 |   12.7 |    35.7% | $0.38 |    $0.06 |     1.6 |
|   5 | codex  |        7 |   1 |       21 |  12 |   5 |       32.5 |   11.5 |    27.6% | $0.33 |    $0.08 |     1.3 |
|   6 | codex  |       11 |   2 |       23 |   9 |   8 |       27.2 |    4.2 |    14.1% | $0.43 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        16 |       33 |        6.0 |    8.4 |    19.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Reparenting a registered canvas under a differently labeled ancestor leaves its Devtools label stale because the observer only watches attribute changes | packages/devtools/src/page/canvasSubscribe.ts:83                          |     1 |     1 | low      |
| D2  | Re-registering a root under an existing ID leaves notice subscriptions on the old root, so the new root emits no change notices                          | packages/devtools/src/page/notices.ts:52 (notices.follow)                 |     – |     0 | medium   |
| D3  | A window `yo` from a second panel or another protocol silently ends the panel being served                                                               | packages/devtools/src/page/hook.ts:79 (serveWindow)                       |     – |     0 | medium   |
| D4  | A probe that throws a non-Error is reported as `[threw: undefined]`                                                                                      | packages/devtools/src/page/handlers.ts:68 (rootState)                     |     – |     0 | low      |
| D5  | History records give entry ids as numbers while the same slice's stack listing gives them as strings                                                     | packages/devtools/src/page/history.ts:24 (recordOf) vs :52 (historySlice) |     – |     0 | low      |
| D6  | get-trace and get-history accept NaN, Infinity and fractional cursors                                                                                    | packages/devtools/src/page/messageShape.ts:38 (isPanelMessage)            |     – |     0 | low      |
| D7  | While a journal is open, get-history reports position from the engine but canUndo/canRedo from the journal                                               | packages/devtools/src/page/history.ts:48 (historySlice)                   |     – |     0 | low      |
| D8  | canvasRoot reads the inspection dep once at attach, so a canvas whose inspection publishes later never follows a scene swap or republished trace         | packages/devtools/src/page/attach.ts:131 (canvasRoot)                     |     – |     0 | medium   |
| D9  | A root subscribed while the canvas has no inspection hears no view changes, though view needs no inspection                                              | packages/devtools/src/page/attach.ts:105 (canvasRoot, source.subscribe)   |     – |     0 | low      |
| D10 | A dep registry that cannot list itself makes every selection change emit a spurious `registry` notice                                                    | packages/devtools/src/page/attach.ts:105 (source.subscribe → onDeps)      |     – |     0 | low      |
| D11 | A root's label change emits no notice by itself; it is announced only when another area of the same root also changes                                    | packages/devtools/src/page/notices.ts:40 (flush)                          |     – |     0 | low      |
| D12 | When a canvas's inspection publishes late, coordinate recording stays on the placeholder instead of moving to the real inspection                        | packages/devtools/src/page/attach.ts:108 (canvasRoot)                     |     2 |     5 | medium   |
| D13 | Closing during transport subscription leaves the transport listener attached                                                                             | packages/devtools/src/page/hook.ts:70 (createDevtoolsHook.connect)        |     2 |     2 | low      |
| D14 | An optional overlay value that the types allow is rejected by the wire message check                                                                     | packages/devtools/src/page/messageShape.ts:17 (isOverlays)                |     2 |     3 | low      |
| D15 | Repeated window greetings from the same panel clear that panel's overlays                                                                                | packages/devtools/src/page/hook.ts:94 (serveWindow)                       |     2 |     3 | medium   |
| D16 | The History tab keeps the previous scene's steps after a scene swap                                                                                      | packages/devtools/src/page/attach.ts:63 (canvasRoot.followHistory)        |     2 |     3 | medium   |
| D17 | A synchronous metadata notification can send a change notice for a root that has been removed                                                            | packages/devtools/src/page/notices.ts:46 (createNotices.flush)            |     2 |     5 | low      |
| D18 | A failed opening handshake leaves its connection subscribed                                                                                              | packages/devtools/src/page/hook.ts:73 (createDevtoolsHook.connect)        |     2 |     1 | medium   |
| D19 | Canvas label changes inside a shadow root go unobserved, leaving the Devtools label stale                                                                | packages/devtools/src/page/canvasSubscribe.ts:89 (watchLabelAttributes)   |     2 |     3 | medium   |
| D20 | Returning to a previously followed trace ring replays its old records                                                                                    | packages/devtools/src/page/followRing.ts:31 (followRing.sync)             |     2 |     2 | medium   |
| D21 | A single group deletion bypasses the per-step history size limits                                                                                        | packages/devtools/src/page/history.ts:14 (opOf)                           |     2 |     1 | low      |
| D22 | Replacing a canvas's inspection can leave the panel displaying the previous scene                                                                        | packages/devtools/src/page/canvasSubscribe.ts:68 (subscribeCanvas)        |     3 |     2 | medium   |
| D23 | Steering sent before the inspection publishes is acknowledged and then lost                                                                              | packages/devtools/src/page/attach.ts:84 (canvasRoot)                      |     3 |     2 | medium   |
| D24 | Re-registering the same root sends duplicate additions and lets the first registration's teardown remove it                                              | packages/devtools/src/page/hook.ts:58 (register)                          |     3 |     2 | low      |
| D25 | An incompatible window greeting can get two protocol mismatch replies                                                                                    | packages/devtools/src/page/hook.ts:89 (serveWindow)                       |     3 |     1 | low      |
| D26 | Moving a detached-input canvas out of its labeled wrapper leaves its previous label in the panel                                                         | packages/devtools/src/page/canvasSubscribe.ts:78 (touchesLabel)           |     3 |     2 | low      |
| D27 | Reorder steps in history omit their target node IDs                                                                                                      | packages/devtools/src/page/history.ts:13 (opOf)                           |     3 |     2 | medium   |
| D28 | An info subscriber can miss a canvas dimension change made by editing the scene                                                                          | packages/devtools/src/page/canvasSubscribe.ts:96 (subscribeCanvasInfo)    |     4 |     1 | low      |
| D29 | History step details show forward ops for undo and cumulative ops for coalesce                                                                           | packages/devtools/src/page/history.ts:25 (recordOf)                       |     4 |     1 | medium   |
| D30 | A removed root can receive steering during its replacement notice                                                                                        | packages/devtools/src/page/hook.ts:60 (register)                          |     4 |     2 | low      |
| D31 | Disconnecting a panel can leave its override applied on an inspection that has since been replaced                                                       | packages/devtools/src/page/attach.ts:84 (canvasRoot)                      |     5 |     1 | medium   |
| D32 | Overlay overrides are lost when the canvas inspection is replaced                                                                                        | packages/devtools/src/page/attach.ts:84 (canvasRoot)                      |     6 |     1 | medium   |
| D33 | The scene inspector reports descendants as visible and unlocked under hidden or locked ancestors                                                         | packages/devtools/src/page/handlers.ts:18 (summaryOf)                     |     6 |     1 | medium   |
