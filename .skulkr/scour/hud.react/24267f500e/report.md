# hud.react: saturation

Repeated blind reviews of the area `hud.react` (10 files, 1217 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report hud.react` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.37 |    $0.03 |     2.4 |
|   3 | codex  |       10 |   2 |       15 |   7 |   7 |       17.3 |    2.3 |    14.6% | $0.35 |    $0.05 |     2.3 |
|   4 | codex  |       14 |   4 |       19 |   8 |   4 |       25.0 |    6.0 |    15.8% | $0.43 |    $0.06 |     2.8 |
|   5 | codex  |       13 |   1 |       20 |   4 |   7 |       20.9 |    0.9 |     4.2% | $0.47 |    $0.08 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       25.9 |    2.9 |     9.3% |       – |
| claude      | Chao2     |        14 |       13 |       18.8 |    5.8 |    14.3% |       – |
| all sources | Chao2     |        20 |       34 |        5.0 |    3.8 |     9.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A theme change can close an active HUD menu or end an edit on the same canvas.                                                             | packages/hud/src/react/useHud.ts (useHud, useAttachOptions); packages/hud/src/attach.ts (bindHud cleanup)         |     1 |     5 | medium   |
| D2  | Cached widget frames can draw stale HUD focus visibility.                                                                                  | packages/hud/src/layerDraw.ts:59 (cachedCommands)                                                                 |     2 |     4 | medium   |
| D3  | Detaching the contribution leaves open presses retained.                                                                                   | packages/hud/src/openPresses.ts:81 (createOpenPresses.watch)                                                      |     2 |     2 | medium   |
| D4  | Window blur lets an old pointerdown label a later press.                                                                                   | packages/hud/src/openPresses.ts:74 (createOpenPresses.watch)                                                      |     2 |     2 | low      |
| D5  | A second pointer can overwrite a live press on the same widget.                                                                            | packages/hud/src/openPresses.ts:50 (createOpenPresses.opened)                                                     |     2 |     4 | medium   |
| D6  | A throwing widget cancel handler strands other presses in the same sweep.                                                                  | packages/hud/src/openPresses.ts:63 (createOpenPresses.watch)                                                      |     2 |     2 | low      |
| D7  | A HUD focus switch can deliver an IME commit to the next editor.                                                                           | packages/hud/src/textInputHost.ts:94 (wireTextInput)                                                              |     2 |     3 | medium   |
| D8  | A HUD editor inside a shadow root cannot take IME focus.                                                                                   | packages/hud/src/textInputHost.ts:70 (wireTextInput)                                                              |     2 |     4 | medium   |
| D9  | The IME candidate anchor stays at the old position after a layout shift.                                                                   | packages/hud/src/textInputHost.ts:140 (watchLayout)                                                               |     2 |     4 | medium   |
| D10 | The loupe keeps using the old canvas when a stable ref receives a new canvas.                                                              | packages/hud/src/react/useLoupe.ts:104 (useLoupe)                                                                 |     2 |     1 | medium   |
| D11 | Replacing the loupe source fails to schedule a paint.                                                                                      | packages/hud/src/react/useLoupe.ts:54 (useLoupe)                                                                  |     2 |     3 | medium   |
| D12 | A stale HUD hit can claim a gesture without delivering it.                                                                                 | packages/hud/src/tool.ts:54 (hudHitClaiming)                                                                      |     2 |     1 | low      |
| D13 | Switching a widget back to cached drawing can reuse an obsolete frame.                                                                     | packages/hud/src/layerDraw.ts:55 (cachedCommands)                                                                 |     2 |     1 | low      |
| D14 | Native paste into a HUD text edit is discarded.                                                                                            | packages/hud/src/textInputHost.ts:104 (wireTextInput)                                                             |     3 |     3 | medium   |
| D15 | HUD measurement gives fallback glyphs different widths from their rendered advances.                                                       | packages/hud/src/measureEnv.ts:22 (hudMeasureEnv)                                                                 |     3 |     3 | medium   |
| D16 | A hidden HUD button can still activate on pointer release.                                                                                 | packages/hud/src/tool.ts:98 (releaseAction)                                                                       |     4 |     2 | medium   |
| D17 | A shared routing contribution sends loupe hover and leave events to other canvases.                                                        | packages/hud/src/tool.ts:245 (createHudContribution)                                                              |     4 |     2 | medium   |
| D18 | A new pointerdown after a missed release can leave the old widget pressed.                                                                 | packages/hud/src/openPresses.ts:56 (createOpenPresses)                                                            |     4 |     2 | medium   |
| D19 | Round widgets with rectangular bounds draw elliptical clips and rings.                                                                     | packages/hud/src/layerDraw.ts:32 (createLayerDraw)                                                                |     4 |     2 | low      |
| D20 | A parked vector loupe can display the new source while reporting a color from the previous source.                                         | packages/hud/src/react/useLoupe.ts:93 (useLoupe)                                                                  |     5 |     1 | medium   |
| D21 | An unrelated pointer release or cancel cancels every open HUD press, including held widgets and presses on other canvases                  | packages/hud/src/openPresses.ts:30                                                                                |     – |     0 | medium   |
| D22 | useHud's attach effect omits canvasRef from its deps, so a new ref object leaves the HUD on the old canvas                                 | packages/hud/src/react/useHud.ts:37                                                                               |     – |     0 | medium   |
| D23 | Captured drag calls a removed or disposed widget's handler on later moves and on end                                                       | packages/hud/src/tool.ts:109                                                                                      |     – |     0 | medium   |
| D24 | A failed attach leaves its surface key in the contribution's surfaces set                                                                  | packages/hud/src/tool.ts:221 (createHudContribution attach)                                                       |     – |     0 | low      |
| D25 | Pending sweep timeouts outlive watch's unwatch and still fire after it                                                                     | packages/hud/src/openPresses.ts:39 (sweep)                                                                        |     – |     0 | low      |
| D26 | The hidden IME input is positioned only when the edit changes, so it is left behind when the canvas moves on the page                      | packages/hud/src/textInputHost.ts:46 (sync)                                                                       |     – |     0 | low      |
| D27 | Release and point actions deliver to a widget taken off the HUD since the press                                                            | packages/hud/src/tool.ts:85 (releaseAction), packages/hud/src/tool.ts:140 (pointAction)                           |     – |     0 | medium   |
| D28 | useHud never attaches when the ref is still empty on the effect's first run                                                                | packages/hud/src/react/useHud.ts:28 (useHud)                                                                      |     – |     0 | medium   |
| D29 | Unwatching on contribution detach discards pending press sweeps, so pressed widgets stay lit                                               | packages/hud/src/openPresses.ts:72 (watch's unwatch), packages/hud/src/tool.ts:213 (createHudContribution attach) |     – |     0 | low      |
| D30 | A focused widget that becomes hidden keeps HUD focus, so IME text, the accessibility mirror and the live region still go to it             | packages/hud/src/textInputHost.ts:105 (onUpdate / onEnd / onInput via target())                                   |     – |     0 | medium   |
| D31 | A printable key that the focused text-editing widget declines runs as a canvas shortcut and is also typed into the edit                    | packages/hud/src/textInputHost.ts:116 (onInput), packages/hud/src/domFocus.ts:42 (onKeyDown)                      |     – |     0 | low      |
| D32 | openPresses keeps the last pointerdown's window and pointer id indefinitely, so a press with no watched pointerdown inherits stale ones    | packages/hud/src/openPresses.ts:51 (createOpenPresses, down)                                                      |     – |     0 | low      |
| D33 | hudMeasureEnv resolves var() against the theme alone, so a token that references another token ignores that token's widget-option override | packages/hud/src/measureEnv.ts:19 (hudMeasureEnv → token)                                                         |     – |     0 | low      |
| D34 | Unwatching one watcher clears the shared `down` state for every other watcher of the same window                                           | packages/hud/src/openPresses.ts:68 (watch → unwatch)                                                              |     – |     0 | low      |
