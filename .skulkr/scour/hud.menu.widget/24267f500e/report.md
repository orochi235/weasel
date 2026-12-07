# hud.menu.widget: saturation

Repeated blind reviews of the area `hud.menu.widget` (8 files, 761 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.5%). The next defect should cost about $0.15. `skulkr scour report hud.menu.widget` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.38 |    $0.03 |     2.5 |
|   3 | codex  |       13 |   6 |       19 |  11 |   8 |       24.0 |    5.0 |    23.6% | $0.29 |    $0.04 |     2.0 |
|   4 | codex  |       11 |   2 |       21 |   8 |   9 |       23.7 |    2.7 |    12.0% | $0.39 |    $0.05 |     4.5 |
|   5 | codex  |       14 |   3 |       24 |   9 |   6 |       29.4 |    5.4 |    13.0% | $0.37 |    $0.06 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       24 |       30.8 |    6.8 |    13.6% |       – |
| claude      | Chao2     |         7 |        2 |        2.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        13 |       25 |        5.0 |    7.5 |    13.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                                                                            | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Dismissal listeners attach to the module window instead of the canvas's window, so dismissal fails for canvases in iframes | packages/hud/src/menu/attachMenuHost.ts:61                                                                       |     2 |     2 | medium   |
| D2  | Active editor swallows Tab/Shift+Tab as handled, so Tab cannot close the menu while a text row is being edited             | packages/hud/src/menu/menuWidget.ts:99                                                                           |     2 |     4 | medium   |
| D3  | A click during IME composition places the caret against a line other than the one drawn                                    | packages/hud/src/menu/menuWidget.ts:204 (pointer → typing.place → caretAt)                                       |     – |     0 | low      |
| D4  | A current row is measured as bold but drawn in regular weight                                                              | packages/hud/src/menu/panelCommands.ts:139 (panelCommands), packages/hud/src/menu/panelCommands.ts:40 (menuFace) |     2 |     4 | medium   |
| D5  | A held number chip can keep invoking a stale row's step behavior after the menu entries change.                            | packages/hud/src/menu/chipRepeat.ts (createChipHold), packages/hud/src/menu/menuWidget.ts (setEntries)           |     1 |     2 | medium   |
| D6  | The accessibility mirror omits the current page.                                                                           | packages/hud/src/menu/accessibleMenu.ts:29 (level)                                                               |     2 |     3 | low      |
| D7  | The picker marks an opaque swatch as selected for a translucent color.                                                     | packages/hud/src/menu/colorPicker.ts:52 (withColorPickers)                                                       |     2 |     1 | low      |
| D8  | Reopening during a blur commit leaves two menu widgets.                                                                    | packages/hud/src/menu/attachMenuHost.ts:42 (sync)                                                                |     2 |     4 | medium   |
| D9  | A second press off a stepper leaves the first hold running.                                                                | packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)                                                          |     2 |     1 | low      |
| D10 | A throwing text setter interrupts widget disposal.                                                                         | packages/hud/src/menu/menuWidget.ts:230 (dispose)                                                                |     2 |     3 | medium   |
| D11 | A tall HUD menu leaves rows below the canvas with no way to scroll to them.                                                | packages/hud/src/menu/menuWidget.ts:22 (createMenuWidget)                                                        |     2 |     4 | medium   |
| D12 | Space fails to activate a text row.                                                                                        | packages/hud/src/menu/menuWidget.ts:103 (menuKey)                                                                |     2 |     3 | low      |
| D13 | Modified Enter activates a text row.                                                                                       | packages/hud/src/menu/menuWidget.ts:103 (menuKey)                                                                |     2 |     1 | low      |
| D14 | A long number display can draw over its stepper chips.                                                                     | packages/hud/src/menu/panelCommands.ts:161 (panelCommands)                                                       |     2 |     2 | medium   |
| D15 | Closing the menu retains the previous widget after focus moves elsewhere.                                                  | packages/hud/src/menu/attachMenuHost.ts:43 (sync)                                                                |     3 |     1 | low      |
| D16 | Equivalent palette colors can be announced as multiple checked radio rows.                                                 | packages/hud/src/menu/colorPicker.ts:51 (withColorPickers)                                                       |     3 |     3 | low      |
| D17 | Button-anchored HUD menus ignore the requested opening side.                                                               | packages/hud/src/menu/menuWidget.ts:134 (createMenuWidget)                                                       |     3 |     1 | medium   |
| D18 | A held number chip keeps stepping after its submenu closes.                                                                | packages/hud/src/menu/menuWidget.ts:151 (createMenuWidget)                                                       |     3 |     3 | medium   |
| D19 | The HUD menu editor swallows the keyboard paste shortcut.                                                                  | packages/hud/src/menu/menuWidget.ts:99 (menuKey)                                                                 |     3 |     2 | medium   |
| D20 | A programmatically opened menu ignores outside presses when its canvas lacks DOM focus.                                    | packages/hud/src/menu/attachMenuHost.ts:62 (attachMenuHost)                                                      |     3 |     2 | medium   |
| D21 | An outside click that leaves focus unchanged fails to dismiss the menu.                                                    | packages/hud/src/menu/attachMenuHost.ts:59 (attachMenuHost)                                                      |     4 |     1 | medium   |
| D22 | The IME anchor stays at the previous caret position after a draw-time reflow.                                              | packages/hud/src/menu/menuWidget.ts:216 (createMenuWidget)                                                       |     4 |     2 | low      |
| D23 | Releasing a step-chip drag over a command runs that command.                                                               | packages/hud/src/menu/menuWidget.ts:175 (pointer)                                                                |     5 |     1 | medium   |
| D24 | Closing a menu can overwrite a newer HUD focus selection.                                                                  | packages/hud/src/menu/attachMenuHost.ts:44 (sync)                                                                |     5 |     1 | low      |
| D25 | Screen readers miss the shortcuts displayed beside HUD menu items.                                                         | packages/hud/src/menu/accessibleMenu.ts:10 (labelOf)                                                             |     5 |     1 | low      |
