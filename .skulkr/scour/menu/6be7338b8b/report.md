# menu: saturation

Repeated blind reviews of the area `menu` (17 files, 826 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report menu` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.23 |    $0.47 |     3.3 |
|   3 | claude |        1 |   0 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.78 |    $0.73 |     2.8 |
|   4 | claude |        1 |   1 |        4 |   3 |   1 |        5.1 |    1.1 |    49.1% | $0.66 |    $0.71 |     2.4 |
|   5 | claude |        2 |   2 |        6 |   5 |   1 |       10.0 |    4.0 |    64.9% | $0.64 |    $0.58 |     2.2 |
|   6 | claude |        1 |   0 |        6 |   5 |   0 |       14.3 |    8.3 |    56.8% | $0.88 |    $0.73 |     3.0 |
|   7 | claude |        1 |   0 |        6 |   4 |   1 |        8.6 |    2.6 |    41.0% | $0.86 |    $0.87 |     2.8 |
|   8 | claude |        5 |   2 |        8 |   4 |   3 |       10.3 |    2.3 |    23.5% | $0.89 |    $0.76 |     3.2 |
|   9 | claude |        3 |   1 |        9 |   5 |   2 |       14.6 |    5.6 |    26.7% | $1.13 |    $0.80 |     2.8 |
|  10 | claude |        2 |   2 |       11 |   7 |   2 |       22.0 |   11.0 |    34.6% | $1.18 |    $0.77 |     2.7 |
|  11 | claude |        2 |   0 |       11 |   5 |   4 |       13.8 |    2.8 |    20.5% | $1.50 |    $0.90 |     3.3 |
|  12 | claude |        2 |   0 |       11 |   4 |   4 |       12.8 |    1.8 |    14.7% | $0.52 |    $0.95 |     1.7 |
|  13 | claude |        1 |   0 |       11 |   4 |   3 |       13.5 |    2.5 |    14.8% | $0.77 |    $1.02 |     2.3 |
|  14 | claude |        1 |   0 |       11 |   4 |   2 |       14.7 |    3.7 |    14.9% | $0.55 |    $1.07 |     1.6 |
|  15 | codex  |        0 |   0 |       11 |   4 |   2 |       14.7 |    3.7 |    14.9% | $0.14 |    $1.08 |     0.1 |
|  16 | codex  |        5 |   5 |       16 |   9 |   2 |       35.0 |   19.0 |    29.1% | $0.29 |    $0.76 |     1.4 |
|  17 | codex  |        9 |   6 |       22 |  12 |   5 |       35.6 |   13.6 |    29.2% | $0.32 |    $0.57 |     1.5 |
|  18 | codex  |        8 |   3 |       25 |  14 |   3 |       55.9 |   30.9 |    29.1% | $0.30 |    $0.51 |     1.3 |
|  19 | codex  |        5 |   0 |       25 |  12 |   5 |       38.6 |   13.6 |    22.1% | $0.27 |    $0.52 |     1.2 |
|  20 | codex  |        8 |   3 |       28 |  15 |   3 |       63.6 |   35.6 |    24.5% | $0.29 |    $0.48 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       18 |       45.5 |   27.5 |    33.2% |       – |
| all sources    | Chao2     |        20 |       28 |       20.0 |   81.0 |    74.3% |       – |
| codex × claude | Chapman   |         – |       28 |      109.0 |   81.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                            | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing setter leaves the rejected value cached as held, and a same-value retry is suppressed by the equality check                   | packages/menu/src/heldValues.ts:12                                                               |     1 |     1 |      0 | medium   |
| D2  | An oversized RTL menu with its anchor past the right edge is placed left of the bounds (e.g. x=-50) instead of clamped to the left bound | packages/menu/src/placement.ts:13                                                                |     1 |     2 |      4 | low      |
| D3  | A pointer move to another menu level keeps the typeahead buffer, so the next letter typed searches the old query in the new level        | packages/menu/src/controller.ts:118 (hoverNow)                                                   |     2 |     0 |      3 | low      |
| D4  | spin reports an arrow key on a disabled number row or in a closed menu as handled though the value does not change                       | packages/menu/src/numberValues.ts:28 (createNumberValues → spin)                                 |     4 |     0 |      3 | low      |
| D5  | Pressing a different submenu row while one is open keeps the old child panel's rect for the diagonal allowance                           | packages/menu/src/controller.ts:118 (openAt), set at controller.ts:88                            |     5 |     0 |      2 | low      |
| D6  | ArrowUp on an empty number row with a min skips over min                                                                                 | packages/menu/src/numberValues.ts:28 (createNumberValues → spin)                                 |     5 |     0 |      3 | low      |
| D7  | A typed key that misses cancels a pending hover-open, so the submenu under a resting pointer never opens                                 | packages/menu/src/controller.ts:142 (createMenuController → key)                                 |     8 |     0 |      1 | low      |
| D8  | The diagonal allowance measures from a stale pointer position after the keyboard opened the submenu                                      | packages/menu/src/controller.ts:150 (createMenuController → hover, headingIntoChild)             |     8 |     0 |      1 | low      |
| D9  | A Turkish `İ` access letter matches case-insensitively in only one direction                                                             | packages/menu/src/access.ts:7 (accessLetter), :12 (accessMatch)                                  |     9 |     0 |      1 | low      |
| D10 | A redraw through setEntries drops every held value set while the menu is open, so number, text and color rows snap back                  | packages/menu/src/heldValues.ts:8 (createHeld), packages/menu/src/controller.ts:189 (setEntries) |    10 |     0 |      2 | medium   |
| D11 | setEntries cancels a pending submenu hover-open, so a submenu under a resting pointer never opens while the host keeps redrawing         | packages/menu/src/controller.ts:191 (setEntries)                                                 |    10 |     0 |      3 | medium   |
| D12 | Enter and Space request editing a read-only color row                                                                                    | packages/menu/src/keys.ts:70 (keyStep)                                                           |    16 |     5 |      0 | medium   |
| D13 | A before-close hook can recursively close the menu                                                                                       | packages/menu/src/controller.ts:127 (finish)                                                     |    16 |     5 |      0 | medium   |
| D14 | A redraw through setEntries can carry an edited number beyond the row's new bounds                                                       | packages/menu/src/controller.ts:188 (setEntries)                                                 |    16 |     5 |      0 | medium   |
| D15 | Replacing the highlighted root row in a redraw leaves its typeahead query active                                                         | packages/menu/src/controller.ts:193 (setEntries)                                                 |    16 |     1 |      0 | medium   |
| D16 | Diagonal grace can still act after a redraw closes its submenu                                                                           | packages/menu/src/hover.ts:109 (createHover.carry)                                               |    16 |     2 |      0 | medium   |
| D17 | A redraw through setEntries can leave a pending hover timer armed for a submenu row the redraw disabled                                  | packages/menu/src/controller.ts:184 (createMenuController.setEntries)                            |    17 |     1 |      0 | low      |
| D18 | A queued diagonal hover clears the highlight when its root target row has been removed                                                   | packages/menu/src/hover.ts:46 (carryDeferred)                                                    |    17 |     1 |      0 | medium   |
| D19 | Pressing the already open submenu row leaves a queued hover switch to a sibling armed                                                    | packages/menu/src/controller.ts:172 (createMenuController.press)                                 |    17 |     1 |      0 | medium   |
| D20 | Rollback after a throwing setter misses a value that a redraw carried to a replacement row, so the rejected value stays held             | packages/menu/src/heldValues.ts:19 (createHeld.write)                                            |    17 |     3 |      0 | medium   |
| D21 | Pressing a disabled submenu row closes the currently open child submenu                                                                  | packages/menu/src/controller.ts:175 (createMenuController.press)                                 |    17 |     1 |      0 | low      |
| D22 | A synchronous redraw during a hover can prevent the hovered submenu from opening                                                         | packages/menu/src/hover.ts:79 (createHover.hoverNow)                                             |    17 |     3 |      0 | medium   |
| D23 | A delayed field commit can write through a row that has since been disabled or removed                                                   | packages/menu/src/heldValues.ts:12 (write)                                                       |    18 |     1 |      0 | medium   |
| D24 | Stepping a blank number row can jump straight to negative infinity                                                                       | packages/menu/src/numberValues.ts:18 (stepFrom)                                                  |    18 |     1 |      0 | medium   |
| D25 | A redraw can carry the highlight to a row while leaving that same row out of onCarry                                                     | packages/menu/src/carryStack.ts:42 (carriedRows)                                                 |    18 |     1 |      0 | low      |
| D26 | A pending hover can open a replacement row's submenu after the original submenu row was removed                                          | packages/menu/src/hover.ts:66 (openHovered)                                                      |    20 |     1 |      0 | low      |
| D27 | Right-to-left placement shifts the menu to the opposite viewport edge when neither side fits                                             | packages/menu/src/placement.ts:21 (flipOrShiftBack)                                              |    20 |     1 |      0 | low      |
| D28 | A disabled number row reports that its step control can move it                                                                          | packages/menu/src/numberValues.ts:23 (menuNumberCanStep)                                         |    20 |     1 |      0 | low      |
