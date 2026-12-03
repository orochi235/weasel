# ui.components.Bar: saturation

Repeated blind reviews of the area `ui.components.Bar` (41 files, 2937 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.93. `skulkr scour report ui.components.Bar` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.47 |    $0.42 |     2.5 |
|   3 | claude |        1 |   0 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $0.69 |    $0.60 |     2.0 |
|   4 | claude |        1 |   0 |        4 |   3 |   0 |        6.3 |    2.3 |    37.5% | $0.66 |    $0.76 |     1.6 |
|   5 | claude |        2 |   1 |        5 |   4 |   0 |        9.8 |    4.8 |    42.9% | $0.76 |    $0.76 |     2.3 |
|   6 | claude |        3 |   1 |        6 |   4 |   1 |        8.5 |    2.5 |    33.1% | $0.89 |    $0.78 |     2.9 |
|   7 | claude |        2 |   2 |        8 |   6 |   1 |       14.4 |    6.4 |    43.7% | $0.97 |    $0.71 |     3.4 |
|   8 | claude |        2 |   2 |       10 |   8 |   1 |       22.3 |   12.3 |    51.5% | $1.24 |    $0.69 |     3.8 |
|   9 | claude |        4 |   1 |       11 |   8 |   1 |       23.4 |   12.4 |    40.8% | $0.71 |    $0.69 |     2.2 |
|  10 | claude |        2 |   0 |       11 |   8 |   1 |       23.6 |   12.6 |    37.1% | $0.63 |    $0.75 |     1.7 |
|  11 | claude |        2 |   0 |       11 |   8 |   1 |       23.7 |   12.7 |    33.9% | $0.62 |    $0.81 |     1.8 |
|  12 | claude |        2 |   0 |       11 |   8 |   1 |       23.8 |   12.8 |    31.3% | $0.65 |    $0.87 |     2.0 |
|  13 | claude |        3 |   0 |       11 |   8 |   0 |       36.8 |   25.8 |    27.9% | $0.84 |    $0.94 |     2.7 |
|  14 | claude |        1 |   0 |       11 |   8 |   0 |       37.0 |   26.0 |    27.0% | $0.70 |    $1.01 |     2.1 |
|  15 | claude |        2 |   0 |       11 |   8 |   0 |       37.1 |   26.1 |    25.3% | $0.54 |    $1.05 |     1.6 |
|  16 | claude |        3 |   0 |       11 |   7 |   1 |       20.8 |    9.8 |    20.2% | $0.83 |    $1.13 |     2.7 |
|  17 | claude |        2 |   0 |       11 |   7 |   1 |       20.9 |    9.9 |    19.1% | $1.37 |    $1.25 |     2.4 |
|  18 | claude |        3 |   3 |       14 |  10 |   1 |       35.3 |   21.3 |    25.3% | $1.55 |    $1.10 |     2.9 |
|  19 | claude |        4 |   1 |       15 |   9 |   3 |       27.8 |   12.8 |    20.2% | $0.84 |    $1.08 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         2 |        6 |        8.5 |    2.5 |    51.0% |       – |
| all sources    | Chao2     |         2 |        6 |        8.5 |    2.5 |    51.0% |       – |
| codex × claude | Chapman   |         – |       15 |       41.0 |   26.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                                                                          | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Overflow fit mixes transformed child widths with the bar's untransformed client width, so a scaled ancestor misjudges overflow                                  | packages/ui/src/components/Bar/useBarOverflow.ts:58                                                                            |     1 |     1 |      0 | low      |
| D2  | Reorder hook overwrites, then removes, a control's aria-keyshortcuts, erasing its own declared shortcuts                                                        | packages/ui/src/components/Bar/useBarReorderKeys.ts:79                                                                         |     1 |     1 |      0 | low      |
| D3  | A Bar.Item with no `in` prop is still marked as a reorder unit at the top level                                                                                 | packages/ui/src/components/Bar/barItems.tsx:66 (lineItems, unit)                                                               |     2 |     0 |     14 | medium   |
| D4  | BarMenu reports its least width to a vertical dock, which reads the value as a length down the column                                                           | packages/ui/src/components/Bar/useMenuLeast.ts:17 (useMenuLeast, measure)                                                      |     2 |     0 |      2 | medium   |
| D5  | A disabled BarMenu still opens its menu on click                                                                                                                | packages/ui/src/components/Bar/BarMenu.tsx:93 (BarMenu, trigger button onPointerDown/onClick)                                  |     5 |     0 |      9 | medium   |
| D6  | The Bar-on-an-arc lab treats any overlay on the page that has a placement as the bar's popover, so it can measure the wrong element                             | packages/ui/src/components/Bar/lab/useBarMeasure.ts:52 (read)                                                                  |     6 |     0 |      1 | low      |
| D7  | When an overflowing bar changes orientation, its folded items keep their lengths measured on the old axis, so the fit count is wrong and can stay wrong         | packages/ui/src/components/Bar/useBarOverflow.ts:66 (useBarOverflow, measure)                                                  |     7 |     0 |      1 | medium   |
| D8  | A duplicate child key logs its warning on every render instead of once                                                                                          | packages/ui/src/components/Bar/barItems.tsx:63 (lineItems, own)                                                                |     7 |     0 |      1 | low      |
| D9  | A reorder's drop marker is drawn on the wrong side of an item turned upright along a curve                                                                      | packages/ui/src/components/Bar/Bar.module.css:315 (:is(.cell, .unit)[data-bar-drop='before'\|'after'])                         |     8 |     0 |      1 | medium   |
| D10 | A BarPopover disabled while open reopens by itself when re-enabled                                                                                              | packages/ui/src/components/Bar/BarPopover.tsx:37 (BarPopover)                                                                  |     8 |     0 |      5 | low      |
| D11 | The reorder live region is absolutely positioned with no positioned ancestor in the bar, so it escapes the bar and can stretch or scroll the page               | packages/ui/src/components/Bar/Bar.module.css:349 (.status)                                                                    |     9 |     0 |      2 | low      |
| D12 | A top-level child whose React key contains a dot gets only its last key segment as its unit key, so a reorder writes the wrong key and merges distinct children | packages/ui/src/components/Bar/barItems.tsx:141 (drawBarItem)                                                                  |    18 |     0 |      1 | medium   |
| D13 | When a menu-overflow bar's root element is replaced, the overflow effect keeps measuring and observing the detached old element                                 | packages/ui/src/components/Bar/useBarOverflow.ts:59 (useBarOverflow effect deps)                                               |    18 |     0 |      1 | low      |
| D14 | Disabling a BarMenu while its menu is open leaves the menu open, where BarPopover closes its popover                                                            | packages/ui/src/components/Bar/BarMenu.tsx:59 (BarMenu)                                                                        |    18 |     0 |      2 | low      |
| D15 | A key the overflow bar has never measured puts every item back on the line for a render, closing an open More menu                                              | packages/ui/src/components/Bar/useBarOverflow.ts:112 (fitting); packages/ui/src/components/Bar/barItems.tsx:100 (tidyDividers) |    19 |     0 |      1 | medium   |
