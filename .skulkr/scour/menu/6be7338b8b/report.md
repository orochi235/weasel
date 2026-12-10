# menu: saturation

Repeated blind reviews of the area `menu` (15 files, 826 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.21. `skulkr scour report menu` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        5 |        6.2 |    1.2 |    32.1% |       – |
| all sources    | Chao2     |        14 |       11 |       14.0 |    4.5 |    29.0% |       – |
| codex × claude | Chapman   |         – |       11 |       15.5 |    4.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                            | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing setter leaves the rejected value cached as held, and a same-value retry is suppressed by the equality check                   | packages/menu/src/heldValues.ts:12                                                               |     1 |     1 |      0 | medium   |
| D2  | An oversized RTL menu with its anchor past the right edge is placed left of the bounds (e.g. x=-50) instead of clamped to the left bound | packages/menu/src/placement.ts:13                                                                |     1 |     1 |      4 | low      |
| D3  | A pointer move to another menu level keeps the typeahead buffer, so the next letter typed searches the old query in the new level        | packages/menu/src/controller.ts:118 (hoverNow)                                                   |     2 |     0 |      3 | low      |
| D4  | spin reports an arrow key on a disabled number row or in a closed menu as handled though the value does not change                       | packages/menu/src/numberValues.ts:28 (createNumberValues → spin)                                 |     4 |     0 |      3 | low      |
| D5  | Pressing a different submenu row while one is open keeps the old child panel's rect for the diagonal allowance                           | packages/menu/src/controller.ts:118 (openAt), set at controller.ts:88                            |     5 |     0 |      2 | low      |
| D6  | ArrowUp on an empty number row with a min skips over min                                                                                 | packages/menu/src/numberValues.ts:28 (createNumberValues → spin)                                 |     5 |     0 |      3 | low      |
| D7  | A typed key that misses cancels a pending hover-open, so the submenu under a resting pointer never opens                                 | packages/menu/src/controller.ts:142 (createMenuController → key)                                 |     8 |     0 |      1 | low      |
| D8  | The diagonal allowance measures from a stale pointer position after the keyboard opened the submenu                                      | packages/menu/src/controller.ts:150 (createMenuController → hover, headingIntoChild)             |     8 |     0 |      1 | low      |
| D9  | A Turkish `İ` access letter matches case-insensitively in only one direction                                                             | packages/menu/src/access.ts:7 (accessLetter), :12 (accessMatch)                                  |     9 |     0 |      1 | low      |
| D10 | A redraw through setEntries drops every held value set while the menu is open, so number, text and color rows snap back                  | packages/menu/src/heldValues.ts:8 (createHeld), packages/menu/src/controller.ts:189 (setEntries) |    10 |     0 |      2 | medium   |
| D11 | setEntries cancels a pending submenu hover-open, so a submenu under a resting pointer never opens while the host keeps redrawing         | packages/menu/src/controller.ts:191 (setEntries)                                                 |    10 |     0 |      3 | medium   |
