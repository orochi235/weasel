# hud.menu.widget: saturation

Repeated blind reviews of the area `hud.menu.widget` (10 files, 761 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report hud.menu.widget` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |   9 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.38 |    $0.03 |     2.5 |
|   3 | codex  |       13 |   6 |       19 |  11 |   8 |       24.0 |    5.0 |    23.6% | $0.29 |    $0.04 |     2.0 |
|   4 | codex  |       11 |   2 |       21 |   8 |   9 |       23.7 |    2.7 |    12.0% | $0.39 |    $0.05 |     4.5 |
|   5 | codex  |       14 |   3 |       24 |   9 |   6 |       29.4 |    5.4 |    13.0% | $0.37 |    $0.06 |     2.4 |
|   6 | codex  |        8 |   8 |       32 |  17 |   6 |       52.1 |   20.1 |    24.8% | $0.42 |    $0.06 |     2.0 |
|   7 | codex  |       12 |   7 |       39 |  19 |  11 |       53.1 |   14.1 |    22.1% | $0.40 |    $0.06 |     1.7 |
|   8 | codex  |        7 |   1 |       40 |  19 |   7 |       62.6 |   22.6 |    21.8% | $0.33 |    $0.06 |     1.3 |
|   9 | codex  |        7 |   1 |       41 |  18 |   9 |       57.0 |   16.0 |    18.6% | $0.35 |    $0.07 |     1.7 |
|  10 | codex  |        8 |   1 |       42 |  18 |   8 |       60.2 |   18.2 |    17.4% | $0.32 |    $0.08 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       34.2 |   16.2 |    19.3% |       – |
| all sources | Chao2     |        18 |       43 |       10.0 |   21.9 |    16.7% |       – |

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
| D26 | Committing one text row can make the same click activate a different row                                                   | packages/hud/src/menu/menuPointer.ts:98 (pressRow)                                                               |     6 |     5 | medium   |
| D27 | A chip hold can transfer to an unrelated number row with the same key                                                      | packages/hud/src/menu/chipRepeat.ts:58 (createChipHold)                                                          |     6 |     5 | medium   |
| D28 | Redrawing the menu can move a text draft to an unrelated field                                                             | packages/hud/src/menu/menuWidget.ts:212 (createMenuWidget.setEntries)                                            |     6 |     5 | medium   |
| D29 | A menu refresh resets a color that the picker was holding                                                                  | packages/hud/src/menu/colorPicker.ts:58 (withColorPickers)                                                       |     6 |     3 | medium   |
| D30 | A tall menu can lose all usable rows while it is scrolled                                                                  | packages/hud/src/menu/menuScroll.ts:29 (rowWindow)                                                               |     6 |     5 | low      |
| D31 | Labels with repeated whitespace can be ellipsized at their natural panel width                                             | packages/hud/src/menu/panelCommands.ts:124 (fitRows)                                                             |     6 |     2 | low      |
| D32 | A link in a menu on an iframe canvas navigates the wrong window                                                            | packages/hud/src/menu/menuWidget.ts:157 (createMenuWidget)                                                       |     6 |     3 | medium   |
| D33 | A replacement menu can restore focus to the widget that preceded an earlier menu                                           | packages/hud/src/menu/attachMenuHost.ts:87 (attachMenuHost.step)                                                 |     6 |     1 | low      |
| D34 | Alpha-preserving palettes can mark two swatches checked                                                                    | packages/hud/src/menu/colorPicker.ts:63 (withColorPickers)                                                       |     7 |     3 | low      |
| D35 | A read-only color with a disabled reason loses its explanation in the accessibility mirror                                 | packages/hud/src/menu/accessibleMenu.ts:17 (descriptionOf)                                                       |     7 |     1 | low      |
| D36 | Scrolling a submenu's parent row out of view leaves the submenu open                                                       | packages/hud/src/menu/menuWidget.ts:187 (scrollTo)                                                               |     7 |     1 | medium   |
| D37 | The HUD ignores the menu opener's explicit reading direction                                                               | packages/hud/src/menu/menuWidget.ts:229 (createMenuWidget)                                                       |     7 |     1 | medium   |
| D38 | The accessible root drops the menu's supplied name                                                                         | packages/hud/src/menu/menuWidget.ts:205 (createMenuWidget)                                                       |     7 |     1 | low      |
| D39 | Space starts text editing during a matching multiword typeahead search                                                     | packages/hud/src/menu/menuWidget.ts:132 (menuKey)                                                                |     7 |     1 | medium   |
| D40 | The initial keyboard highlight can be outside the visible row window                                                       | packages/hud/src/menu/menuWidget.ts:160 (createMenuWidget)                                                       |     7 |     1 | medium   |
| D41 | A failed entry refresh can leave the host and widget out of sync                                                           | packages/hud/src/menu/attachMenuHost.ts:83 (step)                                                                |     8 |     1 | low      |
| D42 | Moving the caret outside the visible row window moves the native input there too                                           | packages/hud/src/menu/menuWidget.ts:82 (createMenuTextInput)                                                     |     9 |     2 | low      |
| D43 | A release can activate a row after the press started on menu padding                                                       | packages/hud/src/menu/menuPointer.ts:67 (createMenuPointer)                                                      |    10 |     1 | low      |
