# routing.interactions.dispatcher.channels_2: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher.channels_2` (11 files, 1055 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report routing.interactions.dispatcher.channels_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.46 |    $0.09 |     1.5 |
|   2 | codex  |        9 |   3 |        8 |   3 |   5 |        8.4 |    0.5 |     5.3% | $0.48 |    $0.12 |     1.6 |
|   3 | codex  |        6 |   2 |       10 |   3 |   5 |       10.6 |    0.6 |     5.9% | $0.46 |    $0.14 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        13 |       24 |       27.7 |    3.7 |    16.5% |       – |
| all sources | Chao2     |        13 |       24 |        3.0 |    3.7 |    16.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Entering the canvas with a field shortcut held bypasses the inFields requirement.                                                  | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:58 (followPointer.arrive)                               |     – |     0 | medium   |
| D2  | A new multitouch gesture can start with its centroid in the previous view’s coordinates.                                           | packages/routing/src/interactions/dispatcher/channels/touchView.ts:28 (touchView.dispatch)                                |     – |     0 | medium   |
| D3  | WebKit pinch fallback can run a second action after an inner surface claims the stream.                                            | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:94 (onGestureChange)                                 |     – |     0 | medium   |
| D4  | A nested widget’s handled wheel can still zoom the enclosing canvas.                                                               | packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput.bubble)                                     |     – |     0 | medium   |
| D5  | AltGr’s typing modifiers leak into a replayed key hold.                                                                            | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:65 (followPointer.arrive)                               |     – |     0 | low      |
| D6  | Replacing a long-press state store leaves the old store holding a live press.                                                      | packages/routing/src/interactions/dispatcher/channels/pointer.ts:75 (holdPublisher)                                       |     – |     0 | medium   |
| D7  | Suppressed Safari pinch wheels still reach other listeners on the canvas.                                                          | packages/routing/src/interactions/dispatcher/channels/wheel.ts:32 (onWheel)                                               |     – |     0 | medium   |
| D8  | A halted pinch can lose its claim after blur, allowing Ctrl-wheel to restart zoom.                                                 | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:74 (halt)                                            |     – |     0 | medium   |
| D9  | A yielded touch can leave permanent bookkeeping in the pointer channel.                                                            | packages/routing/src/interactions/dispatcher/channels/pointer.ts:277 (onMove)                                             |     – |     0 | low      |
| D10 | Keyboard and paste events can escape a modal in an open shadow root.                                                               | packages/routing/src/interactions/dispatcher/channels/modal.ts:49 (inModalOver)                                           |     1 |     1 | medium   |
| D11 | Two pointer dispatcher attachments on the same element can take the same press.                                                    | packages/routing/src/interactions/dispatcher/channels/pointer.ts:249 (takesPress)                                         |     – |     0 | medium   |
| D12 | A sibling canvas that a modal hides with ARIA can still take keys through a shadow root.                                           | packages/routing/src/interactions/dispatcher/channels/modal.ts:23 (hiddenBy)                                              |     – |     0 | medium   |
| D13 | The first held mouse move outside the canvas still runs hover bindings.                                                            | packages/routing/src/interactions/dispatcher/channels/pointer.ts:248 (onMove)                                             |     – |     0 | medium   |
| D14 | Tearing down a listener set mid-drag leaves the pointer pinned in the view resolver, so later hovers route to the stale view       | packages/routing/src/interactions/dispatcher/channels/pointer.ts:262 (onCancel), :352 (dispose)                           |     – |     0 | medium   |
| D15 | A pointer release that yields to an item's own session skips re-resolving the hover cursor                                         | packages/routing/src/interactions/dispatcher/channels/pointer.ts:283 (onUp)                                               |     – |     0 | low      |
| D16 | A WebKit pinch re-routes on every change event, so a pinch drifting across views switches to another view's dispatcher mid-gesture | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:47 (pinchEventOf)                                    |     – |     0 | low      |
| D17 | A canvas-less dispatcher misses React Aria-style modals, so page keys fire behind the dialog                                       | packages/routing/src/interactions/dispatcher/channels/modal.ts:33 (inModalOver)                                           |     – |     0 | low      |
| D18 | A wheel during a drag reaches only the dispatcher of the view under the pointer, not the one running the drag                      | packages/routing/src/interactions/dispatcher/channels/wheel.ts:33 (onWheel), gestureRun.ts:166 (pumpGesture)              |     – |     0 | low      |
| D19 | A non-modal ARIA dialog is treated as modal whenever any ancestor of the canvas is aria-hidden or inert                            | packages/routing/src/interactions/dispatcher/channels/modal.ts:33 (inModalOver)                                           |     – |     0 | low      |
| D20 | Wheel and WebKit pinch send a view's camera the focal point in canvas coordinates instead of view-local ones, so zoom drifts       | packages/routing/src/interactions/dispatcher/channels/wheel.ts:37 (wheelInput); channels/webkitPinch.ts:47 (pinchEventOf) |     – |     0 | medium   |
| D21 | An over-held key whose gesture was ended elsewhere is never removed from `held` on leave                                           | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:79 (leave)                                              |     – |     0 | low      |
| D22 | When the two fingers of a pinch land in different views, the first finger's moves are dropped                                      | packages/routing/src/interactions/dispatcher/channels/pointer.ts:171 (createRecognizer multiTouchInFlight), :270 (onMove) |     – |     0 | low      |
| D23 | When the view under a WebKit pinch closes, later pinch changes are routed to the root camera.                                      | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:62 (pinchEventOf)                                    |     2 |     1 | medium   |
| D24 | If the pressed view disappears before a timed long press fires, the long press runs on the root dispatcher.                        | packages/routing/src/interactions/dispatcher/channels/pointer.ts:118 (holdClock)                                          |     – |     0 | medium   |
| D25 | A multitouch release can end the gestures running on a dispatcher other than the one that owns the touch.                          | packages/routing/src/interactions/dispatcher/channels/touchView.ts:20 (within)                                            |     – |     0 | medium   |
| D26 | A released secondary press can consume a different pointer's context-menu action.                                                  | packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:50 (nativeMenus.take)                                |     1 |     3 | low      |
| D27 | A held over key fails to engage when the pointer crosses from a view without its binding.                                          | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:104 (followPointer.cross)                               |     1 |     3 | medium   |
| D28 | A missed mouse release can synthesize a canvas click at the position where the pointer returns.                                    | packages/routing/src/interactions/dispatcher/channels/pointer.ts:305 (pointerInput.onUp)                                  |     1 |     2 | medium   |
| D29 | An outer wheel-first surface can zoom on the ctrl-wheel copies of an inner surface's WebKit pinch.                                 | packages/routing/src/interactions/dispatcher/channels/wheel.ts:30 (wheelInput.onWheel)                                    |     1 |     2 | medium   |
| D30 | The first ctrl-wheel copy after blur can escape a halted pinch.                                                                    | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:90 (halt)                                            |     1 |     2 | medium   |
| D31 | A canvasless keyboard dispatcher misses inert-backed dialogs in a shadow tree                                                      | packages/routing/src/interactions/dispatcher/channels/modal.ts:35 (hiddenOutside)                                         |     2 |     2 | medium   |
| D32 | A canceled wheel can still invoke the dispatcher on its own surface                                                                | packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput.capture)                                    |     2 |     2 | medium   |
| D33 | Yielded pointer IDs survive when the item releases outside the surface                                                             | packages/routing/src/interactions/dispatcher/channels/pointer.ts:289 (onMove)                                             |     2 |     1 | low      |
| D34 | A second blur lets a halted Safari pinch drive wheel zoom again                                                                    | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:90 (halt)                                            |     3 |     1 | low      |
| D35 | A throwing release handler leaves the pointer's view pinned                                                                        | packages/routing/src/interactions/dispatcher/channels/pointer.ts:306 (onUp)                                               |     3 |     1 | medium   |
