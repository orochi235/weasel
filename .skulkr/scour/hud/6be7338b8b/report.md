# hud: saturation

Repeated blind reviews of the area `hud` (24 files, 2269 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.14, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.08. `skulkr scour report hud` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.18 |    $0.04 |     0.2 |
|   2 | claude |        5 |   4 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $1.32 |    $0.17 |     2.3 |
|   3 | claude |        3 |   1 |       10 |   8 |   1 |       19.3 |    9.3 |    54.7% | $0.97 |    $0.25 |     2.6 |
|   4 | claude |        3 |   1 |       11 |   8 |   2 |       23.0 |   12.0 |    42.9% | $1.02 |    $0.32 |     3.1 |
|   5 | claude |        5 |   1 |       12 |   7 |   3 |       18.5 |    6.5 |    27.5% | $0.80 |    $0.36 |     2.8 |
|   6 | claude |        3 |   3 |       15 |  10 |   3 |       28.9 |   13.9 |    37.2% | $1.59 |    $0.39 |     3.1 |
|   7 | claude |        1 |   1 |       16 |  11 |   3 |       33.3 |   17.3 |    40.3% | $1.30 |    $0.45 |     3.9 |
|   8 | claude |        4 |   3 |       19 |  13 |   4 |       37.5 |   18.5 |    41.2% | $0.83 |    $0.42 |     2.4 |
|   9 | claude |        4 |   1 |       20 |  12 |   5 |       32.8 |   12.8 |    32.9% | $0.76 |    $0.44 |     2.2 |
|  10 | claude |        3 |   1 |       21 |  12 |   6 |       31.8 |   10.8 |    30.0% | $0.79 |    $0.46 |     2.3 |
|  11 | claude |        3 |   1 |       22 |  12 |   7 |       31.4 |    9.4 |    27.6% | $1.35 |    $0.50 |     4.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        5 |          – |      – |        – |       – |
| claude         | Chao2     |        10 |       19 |       26.5 |    7.5 |    26.0% |       – |
| all sources    | Chao2     |        11 |       22 |       31.4 |    9.4 |    27.6% |       – |
| codex × claude | Chapman   |         – |       22 |       39.0 |   17.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                             | where                                                                                                             | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An unrelated pointer release or cancel cancels every open HUD press, including held widgets and presses on other canvases                                                          | packages/hud/src/openPresses.ts:30                                                                                |     1 |     1 |      4 | medium   |
| D2  | useHud's attach effect omits canvasRef from its deps, so a new ref object leaves the HUD on the old canvas                                                                         | packages/hud/src/react/useHud.ts:37                                                                               |     1 |     1 |      0 | medium   |
| D3  | Layer cache calls widget deps without focusVisible, unlike the draw cache, so a focus-ring-only change leaves stale commands on screen                                             | packages/hud/src/attach.ts:110                                                                                    |     1 |     1 |      0 | low      |
| D4  | Accessibility mirror erases the host canvas's preexisting aria-owns and aria-activedescendant                                                                                      | packages/hud/src/accessibleMirror.ts:70                                                                           |     1 |     1 |      0 | medium   |
| D5  | Captured drag calls a removed or disposed widget's handler on later moves and on end                                                                                               | packages/hud/src/tool.ts:109                                                                                      |     1 |     1 |      1 | medium   |
| D6  | A failed attach leaves its surface key in the contribution's surfaces set                                                                                                          | packages/hud/src/tool.ts:221 (createHudContribution attach)                                                       |     2 |     0 |      3 | low      |
| D7  | Pending sweep timeouts outlive watch's unwatch and still fire after it                                                                                                             | packages/hud/src/openPresses.ts:39 (sweep)                                                                        |     2 |     0 |      1 | low      |
| D8  | glyphCommands hard-codes the icon frame and stroke width instead of using the values @weasel-js/icons exports                                                                      | packages/hud/src/glyph.ts:142 (glyphCommands), packages/hud/src/glyph.ts:11 (ROOT)                                |     2 |     0 |      2 | low      |
| D9  | A closing tag whose opening tag the tag regex failed to match pops the parent frame                                                                                                | packages/hud/src/glyph.ts:33 (tags), packages/hud/src/glyph.ts:154 (glyphCommands)                                |     2 |     0 |      1 | low      |
| D10 | The hidden IME input is positioned only when the edit changes, so it is left behind when the canvas moves on the page                                                              | packages/hud/src/textInputHost.ts:46 (sync)                                                                       |     3 |     0 |      2 | low      |
| D11 | Switching apps or windows blurs the document, which drops HUD keyboard focus and ends a running text edit                                                                          | packages/hud/src/domFocus.ts:70 (wireFocus onBlur); packages/hud/src/textInputHost.ts:94 (onBlur)                 |     4 |     0 |      1 | low      |
| D12 | The hit walk stops at the first widget it hits, even one that claims only some gestures, so a gesture that widget declines goes to the scene instead of the widgets beneath it     | packages/hud/src/attach.ts:79 (widgetAt)                                                                          |     5 |     0 |      1 | medium   |
| D13 | Release and point actions deliver to a widget taken off the HUD since the press                                                                                                    | packages/hud/src/tool.ts:85 (releaseAction), packages/hud/src/tool.ts:140 (pointAction)                           |     6 |     0 |      5 | medium   |
| D14 | useHud never attaches when the ref is still empty on the effect's first run                                                                                                        | packages/hud/src/react/useHud.ts:28 (useHud)                                                                      |     6 |     0 |      2 | low      |
| D15 | Unwatching on contribution detach discards pending press sweeps, so pressed widgets stay lit                                                                                       | packages/hud/src/openPresses.ts:72 (watch's unwatch), packages/hud/src/tool.ts:213 (createHudContribution attach) |     6 |     0 |      2 | low      |
| D16 | A focused widget that becomes hidden keeps HUD focus, so IME text, the accessibility mirror and the live region still go to it                                                     | packages/hud/src/textInputHost.ts:105 (onUpdate / onEnd / onInput via target())                                   |     7 |     0 |      2 | medium   |
| D17 | Clearing the accessibility mirror restores the canvas's aria-owns / aria-activedescendant from a snapshot taken at attach, so it overwrites any change the host made to them later | packages/hud/src/accessibleMirror.ts:66 (mirrorFocusedTree, restore in clear)                                     |     8 |     0 |      1 | low      |
| D18 | A printable key that the focused text-editing widget declines runs as a canvas shortcut and is also typed into the edit                                                            | packages/hud/src/textInputHost.ts:116 (onInput), packages/hud/src/domFocus.ts:42 (onKeyDown)                      |     8 |     0 |      1 | low      |
| D19 | openPresses keeps the last pointerdown's window and pointer id indefinitely, so a press with no watched pointerdown inherits stale ones                                            | packages/hud/src/openPresses.ts:51 (createOpenPresses, down)                                                      |     8 |     0 |      2 | low      |
| D20 | glyphCommands drops a shape's or group's opacity attribute                                                                                                                         | packages/hud/src/glyph.ts:128 (frameFor)                                                                          |     9 |     0 |      1 | low      |
| D21 | The accessibility mirror never marks the root node as the active descendant                                                                                                        | packages/hud/src/accessibleMirror.ts:21 (activeIn)                                                                |    10 |     0 |      1 | low      |
| D22 | Pressing a modifier key alone after a pointer press turns on the focus ring                                                                                                        | packages/hud/src/domFocus.ts:46 (wireFocus → onKeyDown)                                                           |    11 |     0 |      1 | low      |
