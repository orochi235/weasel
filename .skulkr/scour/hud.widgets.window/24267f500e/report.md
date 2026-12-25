# hud.widgets.window: saturation

Repeated blind reviews of the area `hud.widgets.window` (10 files, 980 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.30. `skulkr scour report hud.widgets.window` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.29 |    $0.04 |     1.3 |
|   3 | codex  |        8 |   0 |       11 |   3 |   8 |       11.4 |    0.4 |     4.3% | $0.30 |    $0.07 |     1.2 |
|   4 | codex  |        8 |   2 |       13 |   4 |   4 |       14.5 |    1.5 |     8.9% | $0.30 |    $0.08 |     1.0 |
|   5 | codex  |        8 |   0 |       13 |   2 |   5 |       13.3 |    0.3 |     2.5% | $0.28 |    $0.10 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       16.3 |    1.3 |     7.2% |       – |
| all sources | Chao2     |         6 |       15 |        5.0 |    1.3 |     7.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                           | where                                                                | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Content press released across the border within the drag threshold fires onContentClick with a frame point; release zone unchecked                                               | packages/hud/src/widgets/window/windowDrag.ts:82                     |     – |     0 | medium   |
| D2  | Close hit zone spans the full titlebar height in the close columns, so presses below the drawn close box close the window                                                        | packages/hud/src/widgets/window/zones.ts:52                          |     – |     0 | low      |
| D3  | Resizing a titled window from the top edge can leave its titlebar and close control above the canvas and unreachable, since resize is not clamped to the host on drag or release | packages/hud/src/widgets/window/windowDrag.ts (createWindowDrag)     |     1 |     2 | medium   |
| D4  | Round windows ignore the configured minimum height                                                                                                                               | packages/hud/src/widgets/window/windowLayout.ts:40 (windowLayoutFor) |     2 |     4 | medium   |
| D5  | Round corner resize cannot shrink along one axis                                                                                                                                 | packages/hud/src/widgets/window/roundZones.ts:49 (squareDrag)        |     2 |     3 | medium   |
| D6  | A drag that starts on the close box can close the window on release                                                                                                              | packages/hud/src/widgets/window/windowDrag.ts:92 (release)           |     2 |     4 | medium   |
| D7  | A rect window can lose its entire move grip                                                                                                                                      | packages/hud/src/widgets/window/windowLayout.ts:38 (windowLayoutFor) |     2 |     2 | medium   |
| D8  | Pressing the visible top of the close box resizes the window instead of closing it                                                                                               | packages/hud/src/widgets/window/zones.ts:46 (zoneAt)                 |     2 |     4 | medium   |
| D9  | Host clamping moves the frame after its content has been drawn                                                                                                                   | packages/hud/src/widgets/window/window.ts:178 (createWindow.draw)    |     2 |     4 | medium   |
| D10 | Cancelling a drag can undo the clamp applied when the host resized                                                                                                               | packages/hud/src/widgets/window/windowDrag.ts:68 (createWindowDrag)  |     2 |     4 | medium   |
| D11 | A compact bare passing window can have no content area                                                                                                                           | packages/hud/src/widgets/window/windowLayout.ts:39 (windowLayoutFor) |     2 |     2 | medium   |
| D12 | Window titles can extend below the titlebar                                                                                                                                      | packages/hud/src/widgets/window/windowFrame.ts:121 (drawWindowFrame) |     2 |     2 | medium   |
| D13 | Cached title truncation survives asynchronous font loading, leaving a stale truncation                                                                                           | packages/hud/src/widgets/window/window.ts:143 (createWindow.deps)    |     2 |     2 | medium   |
| D14 | The grip's visible lower dots can pass presses through to the canvas                                                                                                             | packages/hud/src/widgets/window/windowFrame.ts:115 (drawWindowFrame) |     4 |     1 | low      |
| D15 | A custom stance with border-style none still draws a window border                                                                                                               | packages/hud/src/widgets/window/windowFrame.ts:102 (drawWindowFrame) |     4 |     1 | low      |
