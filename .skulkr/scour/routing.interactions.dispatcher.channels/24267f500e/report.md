# routing.interactions.dispatcher.channels: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher.channels` (20 files, 2064 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report routing.interactions.dispatcher.channels` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       20 |  19 |       20 |  19 |   1 |       62.8 |   42.8 |    81.9% | $0.47 |    $0.02 |     3.3 |
|   3 | codex  |       13 |   6 |       26 |  20 |   5 |       52.7 |   26.7 |    48.5% | $0.40 |    $0.03 |     2.8 |
|   4 | codex  |       14 |   6 |       32 |  22 |   6 |       62.3 |   30.3 |    39.6% | $0.41 |    $0.04 |     3.0 |
|   5 | codex  |       18 |   4 |       36 |  16 |  16 |       42.4 |    6.4 |    16.4% | $0.43 |    $0.05 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        36 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       36 |       42.7 |    6.7 |    17.6% |       – |
| all sources | Chao2     |        42 |       36 |        5.0 |    7.8 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                                                 | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A drop preview can remain in the previous view after the drop is routed to a new view.                           | packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:21                               |     1 |     5 | medium   |
| D2  | Entering the canvas with a field shortcut held bypasses the inFields requirement.                                | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:58 (followPointer.arrive)           |     2 |     4 | medium   |
| D3  | Teardown can strand held keys on removed view dispatchers.                                                       | packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)                |     2 |     2 | medium   |
| D4  | Pointer capture keeps over-only key bindings active outside a surface.                                           | packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)             |     2 |     2 | medium   |
| D5  | Keyboard shortcuts can route to the wrong view under a resting pointer.                                          | packages/routing/src/interactions/dispatcher/channels/keyboard.ts:131 (keyboardInput.press)           |     2 |     1 | medium   |
| D6  | Moving into another view leaves the previous view’s targeted hover active.                                       | packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:37 (hoverReports.hover)           |     2 |     4 | medium   |
| D7  | A held-hover binding in another view is skipped for the rest of the press.                                       | packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:74 (hoverHeard.hears)            |     2 |     2 | medium   |
| D8  | A new multitouch gesture can start with its centroid in the previous view’s coordinates.                         | packages/routing/src/interactions/dispatcher/channels/touchView.ts:28 (touchView.dispatch)            |     2 |     4 | medium   |
| D9  | WebKit pinch fallback can run a second action after an inner surface claims the stream.                          | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:94 (onGestureChange)             |     2 |     2 | medium   |
| D10 | Unbound secondary presses lose the browser’s context menu.                                                       | packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:21 (onContextMenu)               |     2 |     2 | medium   |
| D11 | A nested widget’s handled wheel can still zoom the enclosing canvas.                                             | packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput.bubble)                 |     2 |     1 | medium   |
| D12 | Asynchronous drops can dispatch into the root after their destination view disappears.                           | packages/routing/src/interactions/dispatcher/channels/ingest.ts:112 (onDrop materialization callback) |     2 |     2 | medium   |
| D13 | A widget’s prevented keystroke can be replayed when the pointer enters the canvas.                               | packages/routing/src/interactions/dispatcher/channels/keyboard.ts:78 (keyboardInput.onKeyDown)        |     2 |     2 | medium   |
| D14 | AltGr’s typing modifiers leak into a replayed key hold.                                                          | packages/routing/src/interactions/dispatcher/channels/overKeys.ts:65 (followPointer.arrive)           |     2 |     1 | low      |
| D15 | A bubbled context menu can be suppressed by an unrelated pointer hold.                                           | packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:23 (onContextMenu)               |     2 |     1 | low      |
| D16 | Replacing a long-press state store leaves the old store holding a live press.                                    | packages/routing/src/interactions/dispatcher/channels/pointer.ts:75 (holdPublisher)                   |     2 |     2 | medium   |
| D17 | Removing the hover listeners can leave a hover action’s UI visible.                                              | packages/routing/src/interactions/dispatcher/attachInput.ts:153 (attachInput teardown)                |     2 |     2 | medium   |
| D18 | Disabling ingestion on the key owner also disables its peer’s paste handler.                                     | packages/routing/src/interactions/dispatcher/attachInput.ts:115 (attachInput)                         |     2 |     1 | medium   |
| D19 | A second dispatcher on the same element clears the drag-over indicator.                                          | packages/routing/src/interactions/dispatcher/channels/ingest.ts:45 (onDragOver)                       |     2 |     2 | medium   |
| D20 | Suppressed Safari pinch wheels still reach other listeners on the canvas.                                        | packages/routing/src/interactions/dispatcher/channels/wheel.ts:32 (onWheel)                           |     2 |     2 | medium   |
| D21 | A halted pinch can lose its claim after blur, allowing Ctrl-wheel to restart zoom.                               | packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:74 (halt)                        |     3 |     2 | medium   |
| D22 | Rejecting a drop on placeholder data prevents the action from receiving the materialized data.                   | packages/routing/src/interactions/dispatcher/channels/ingest.ts:82 (onDrop)                           |     3 |     1 | medium   |
| D23 | Ctrl+Alt+Space can dispatch a plain Space shortcut.                                                              | packages/routing/src/interactions/dispatcher/channels/keyboard.ts:25 (typedWithAltGraph)              |     3 |     1 | medium   |
| D24 | A yielded touch can leave permanent bookkeeping in the pointer channel.                                          | packages/routing/src/interactions/dispatcher/channels/pointer.ts:277 (onMove)                         |     3 |     1 | low      |
| D25 | Releasing a leader key can leave a second keymap held.                                                           | packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts:33 (release)                      |     3 |     2 | medium   |
| D26 | A focused widget that stops a modifier key event can leave hover and drag modifier state stale.                  | packages/routing/src/interactions/dispatcher/attachInput.ts:183 (listenPointer)                       |     3 |     2 | medium   |
| D27 | A capture-phase keyboard dispatcher can invoke a bubble-phase peer before the focused widget receives the event. | packages/routing/src/interactions/dispatcher/channels/keyboard.ts:86 (keyboardInput.onKeyDown)        |     4 |     1 | medium   |
| D28 | A keyboard-only dispatcher can leave over bindings routed to the wrong view.                                     | packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)             |     4 |     1 | medium   |
| D29 | On teardown, a channel can clear a shared cursor override it never set.                                          | packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:52 (cursorOverride.clear)        |     4 |     1 | medium   |
| D30 | An unrelated right-click can trigger a pending pen or touch long-press prematurely.                              | packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:23 (contextMenuInput)            |     4 |     2 | low      |
| D31 | Ctrl+Alt chords in text fields can be misclassified as AltGr on non-QWERTY layouts.                              | packages/routing/src/interactions/dispatcher/channels/keyboard.ts:24 (typedWithAltGraph)              |     4 |     2 | medium   |
| D32 | Keyboard and paste events can escape a modal in an open shadow root.                                             | packages/routing/src/interactions/dispatcher/channels/modal.ts:49 (inModalOver)                       |     4 |     1 | medium   |
| D33 | Removing a view and tearing down input can strand an active pointer gesture.                                     | packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)                |     5 |     1 | medium   |
| D34 | Hover leave reports held as false while a pointer is still down.                                                 | packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:61 (hoverReports.leave)           |     5 |     1 | low      |
| D35 | An active gesture can leave an obsolete hover prediction in the trace.                                           | packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:214 (hoverCursorInput.changed)   |     5 |     1 | low      |
| D36 | Two pointer dispatcher attachments on the same element can take the same press.                                  | packages/routing/src/interactions/dispatcher/channels/pointer.ts:249 (takesPress)                     |     5 |     1 | medium   |
