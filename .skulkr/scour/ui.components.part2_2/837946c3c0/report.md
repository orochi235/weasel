# ui.components.part2_2: saturation

Repeated blind reviews of the area `ui.components.part2_2` (18 files, 1250 lines) at the frozen commit
`837946c3c0`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report ui.components.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.98 |    $0.20 |     2.3 |
|   2 | claude |        3 |   3 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.61 |    $0.20 |     2.0 |
|   3 | claude |        4 |   2 |       10 |   8 |   2 |       20.7 |   10.7 |    53.3% | $1.22 |    $0.28 |     2.5 |
|   4 | claude |        5 |   2 |       12 |   8 |   3 |       20.0 |    8.0 |    37.6% | $0.68 |    $0.29 |     1.6 |
|   5 | claude |        2 |   1 |       13 |   9 |   2 |       29.2 |   16.2 |    42.6% | $0.59 |    $0.31 |     1.6 |
|   6 | claude |        4 |   1 |       14 |   8 |   4 |       20.7 |    6.7 |    29.0% | $0.74 |    $0.34 |     1.7 |
|   7 | claude |        2 |   0 |       14 |   8 |   4 |       20.9 |    6.9 |    27.4% | $0.70 |    $0.39 |     1.9 |
|   8 | claude |        0 |   0 |       14 |   8 |   4 |       21.0 |    7.0 |    28.0% | $0.75 |    $0.45 |     1.6 |
|   9 | claude |        1 |   0 |       14 |   8 |   3 |       23.5 |    9.5 |    28.1% | $0.69 |    $0.50 |     1.5 |
|  10 | claude |        1 |   1 |       15 |   9 |   3 |       27.1 |   12.1 |    31.0% | $0.74 |    $0.51 |     1.7 |
|  11 | claude |        1 |   1 |       16 |  10 |   3 |       31.2 |   15.2 |    33.7% | $0.98 |    $0.54 |     2.4 |
|  12 | claude |        2 |   1 |       17 |  10 |   4 |       28.5 |   11.5 |    31.1% | $1.10 |    $0.57 |     2.8 |
|  13 | claude |        1 |   0 |       17 |  10 |   4 |       28.5 |   11.5 |    30.2% | $0.74 |    $0.62 |     1.9 |
|  14 | claude |        0 |   0 |       17 |  10 |   4 |       28.6 |   11.6 |    30.4% | $0.90 |    $0.67 |     2.6 |
|  15 | claude |        1 |   0 |       17 |  10 |   4 |       28.7 |   11.7 |    29.6% | $1.28 |    $0.75 |     3.2 |
|  16 | codex  |        1 |   1 |       18 |  11 |   4 |       32.2 |   14.2 |    31.8% | $0.01 |    $0.71 |     0.2 |
|  17 | codex  |       14 |  12 |       30 |  21 |   6 |       64.6 |   34.6 |    43.1% | $0.30 |    $0.43 |     2.4 |
|  18 | codex  |       12 |   4 |       34 |  17 |  14 |       43.7 |    9.7 |    26.3% | $0.28 |    $0.39 |     2.0 |
|  19 | codex  |       13 |   4 |       38 |  19 |   9 |       57.0 |   19.0 |    25.1% | $0.38 |    $0.36 |     2.2 |
|  20 | codex  |       13 |   2 |       40 |  17 |  10 |       53.7 |   13.7 |    18.8% | $0.28 |    $0.35 |     2.0 |
|  21 | codex  |       16 |   0 |       40 |  14 |   9 |       50.4 |   10.4 |    13.0% | $0.37 |    $0.36 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         8 |        4 |        4.4 |    0.4 |    25.0% |       – |
| codex          | Chao2     |         6 |       26 |       34.4 |    8.4 |    11.1% |       – |
| all sources    | Chao2     |        21 |       40 |       21.0 |   80.5 |    66.8% |       – |
| claude × codex | Chapman   |         – |       40 |      120.5 |   80.5 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                                                                      | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A drop at the end of a grid whose last row is expanded draws its line between that row and its detail row                                   | packages/ui/src/components/DataGrid/DataGridRow.tsx:60 (DataGridRow)                                                                       |     1 |      4 |     0 | low      |
| D2  | A dragged expanded row dims, but its detail row stays at full opacity                                                                       | packages/ui/src/components/DataGrid/DataGridRow.tsx:115 (DataGridRow)                                                                      |     1 |      1 |     0 | low      |
| D3  | A disabled grid's activatable rows still light up on hover                                                                                  | packages/ui/src/components/DataGrid/DataGrid.module.css:96 (.clickable:hover > td)                                                         |     1 |      1 |     0 | low      |
| D4  | Grid cells are hard-aligned `left`, so in a right-to-left layout text sits on the wrong side while numeric columns follow `end`             | packages/ui/src/components/DataGrid/DataGrid.module.css:16 (.table th, .table td)                                                          |     1 |      5 |     0 | low      |
| D5  | The palette's combobox points `aria-controls` at a listbox that is not rendered                                                             | packages/ui/src/components/CommandPalette/CommandPalette.tsx:235 (CommandPalette)                                                          |     1 |      1 |     0 | low      |
| D6  | Keyboard navigation that scrolls the palette list hands the highlight to whatever row lands under a resting pointer                         | packages/ui/src/components/CommandPalette/CommandPalette.tsx:122 (PaletteRow onMouseEnter), :76 (PaletteList scroll effect)                |     2 |      5 |     0 | medium   |
| D7  | A renderDetail returning false or '' still renders an empty expanded detail row                                                             | packages/ui/src/components/DataGrid/DataGridRow.tsx:63 and :121 (DataGridRow)                                                              |     2 |      2 |     0 | low      |
| D8  | A sorted column changed to sortable: false keeps its sort and arrow with no way to clear them                                               | packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid sort state), packages/ui/src/components/DataGrid/DataGridHead.tsx:24        |     2 |      1 |     0 | low      |
| D9  | DataGridRow's own control-click selector disagrees with gestures' CONTROL_SELECTOR, so some clicks are classified differently               | packages/ui/src/components/DataGrid/DataGridRow.tsx:11 (WIDGET_ROLES / INTERACTIVE / fromControl)                                          |     3 |      1 |     1 | low      |
| D10 | The palette's settings dialog titles a variant entry differently from the row that opened it                                                | packages/ui/src/components/CommandPalette/CommandPalette.tsx:205 (CommandPalette, PrefsDialog title)                                       |     3 |      2 |     0 | low      |
| D11 | DataGrid computes a drag ghost on every pointer move but never draws it                                                                     | packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid)                                                                            |     4 |      2 |     0 | low      |
| D12 | An empty-string kind produces a selection summary like "3 s selected"                                                                       | packages/ui/src/components/CommandPalette/selectionSummary.ts:23 (describeSelection)                                                       |     4 |      1 |     0 | low      |
| D13 | When a new query leaves the highlight index unchanged, the palette list does not scroll back to the highlighted row                         | packages/ui/src/components/CommandPalette/CommandPalette.tsx:78 (PaletteList effect)                                                       |     5 |      1 |     0 | low      |
| D14 | A highlight picked before a registry re-read keeps its index and lands on a different entry                                                 | packages/ui/src/components/CommandPalette/CommandPalette.tsx:165 (CommandPalette, `picked` clamp)                                          |     6 |      1 |     2 | low      |
| D15 | A disabled grid with no reason still shows a pointer cursor and hover highlight on its sort headers                                         | packages/ui/src/components/DataGrid/DataGrid.module.css:40 (.sortButton, .sortButton:hover, .sortButton[data-disabled])                    |    10 |      2 |     0 | low      |
| D16 | An uncontrolled DataGrid keeps expanded ids of departed rows, so a returning id reopens expanded and the set grows unbounded with row churn | packages/ui/src/components/DataGrid/DataGrid.tsx:176 (useExpanded)                                                                         |    11 |      1 |     1 | medium   |
| D17 | In a sorted DataGrid, the drag handles report a move the consumer cannot apply, so the dragged row snaps back                               | packages/ui/src/components/DataGrid/DataGrid.tsx:117 (DataGrid, useReorderDragList items from shownRows)                                   |    12 |      1 |     0 | medium   |
| D18 | Selecting an unregistered command that is still visible closes the palette without running an action.                                       | packages/ui/src/components/CommandPalette/usePaletteItems.ts:34; packages/ui/src/components/CommandPalette/CommandPalette.tsx:195 and :203 |    16 |      0 |     1 | low      |
| D19 | The palette evaluates active-scope action enablement using its own dependencies.                                                            | packages/ui/src/components/CommandPalette/usePaletteItems.ts:42 (usePaletteItems)                                                          |    17 |      0 |     4 | medium   |
| D20 | The palette omits an action variant's world point when checking enablement.                                                                 | packages/ui/src/components/CommandPalette/usePaletteItems.ts:53 (usePaletteItems)                                                          |    17 |      0 |     4 | medium   |
| D21 | Palette options execute before a mouse click is confirmed.                                                                                  | packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)                                                              |    17 |      0 |     5 | medium   |
| D22 | CycleButton changes its value in a read-only scope.                                                                                         | packages/ui/src/components/CycleButton/CycleButton.tsx:75 (CycleButtonInner)                                                               |    17 |      0 |     5 | medium   |
| D23 | A reorder can commit after the grid becomes disabled or read-only.                                                                          | packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)                                                                            |    17 |      0 |     5 | medium   |
| D24 | Clicking a portaled cell control also activates the row.                                                                                    | packages/ui/src/components/DataGrid/DataGridRow.tsx:17 (fromControl)                                                                       |    17 |      0 |     5 | medium   |
| D25 | Drag ghosts add duplicate live cell controls to the tab order.                                                                              | packages/ui/src/components/DataGrid/DataGrid.tsx:169 (DataGrid)                                                                            |    17 |      0 |     2 | medium   |
| D26 | Column cell classes also apply to the header.                                                                                               | packages/ui/src/components/DataGrid/DataGridHead.tsx:29 (DataGridHead)                                                                     |    17 |      0 |     4 | low      |
| D27 | A truncated Unicode row ID crashes a grid with details.                                                                                     | packages/ui/src/components/DataGrid/DataGrid.tsx:159 (DataGrid)                                                                            |    17 |      0 |     4 | low      |
| D28 | The mixed control size story cannot commit a width edit.                                                                                    | packages/ui/src/components/ControlSize/ControlSize.stories.tsx:29 (Controls)                                                               |    17 |      0 |     4 | low      |
| D29 | The selection footer mispluralizes common irregular kind labels.                                                                            | packages/ui/src/components/CommandPalette/selectionSummary.ts:8 (pluralize)                                                                |    17 |      0 |     3 | low      |
| D30 | Running a palette command can execute an action from a different scope.                                                                     | packages/ui/src/components/CommandPalette/CommandPalette.tsx:203 (run)                                                                     |    17 |      0 |     1 | medium   |
| D31 | An initially open command palette omits actions registered during mount.                                                                    | packages/ui/src/components/CommandPalette/usePaletteItems.ts:34 (usePaletteItems)                                                          |    18 |      0 |     2 | medium   |
| D32 | The ColorMode story updates its readout without changing its theme.                                                                         | packages/ui/src/components/CycleButton/CycleButton.stories.tsx:20 (ColorMode render)                                                       |    18 |      0 |     1 | low      |
| D33 | Disabled grid header buttons remain focusable without announcing why they are disabled.                                                     | packages/ui/src/components/DataGrid/DataGridHead.tsx:33 (DataGridHead)                                                                     |    18 |      0 |     3 | medium   |
| D34 | Grid styles make headers in nested detail tables sticky.                                                                                    | packages/ui/src/components/DataGrid/DataGrid.module.css:30 (.table th)                                                                     |    18 |      0 |     1 | low      |
| D35 | Adding or removing a container size resets the controls it contains.                                                                        | packages/ui/src/components/ControlSize/ControlSize.tsx:46 (withControlSize)                                                                |    19 |      0 |     3 | medium   |
| D36 | A custom label element hides the cycle button's current and next options from assistive technology.                                         | packages/ui/src/components/CycleButton/CycleButton.tsx:73 (CycleButtonInner)                                                               |    19 |      0 |     1 | low      |
| D37 | Holding Enter or Space repeatedly activates the row.                                                                                        | packages/ui/src/components/DataGrid/DataGridRow.tsx:81 (DataGridRow)                                                                       |    19 |      0 |     2 | medium   |
| D38 | The settings dialog can open before the host has closed the command palette.                                                                | packages/ui/src/components/CommandPalette/CommandPalette.tsx:227 (CommandPalette)                                                          |    19 |      0 |     3 | medium   |
| D39 | A disclosure announces an expanded detail row when no detail row is rendered.                                                               | packages/ui/src/components/DataGrid/DataGridRow.tsx:100 (DataGridRow)                                                                      |    20 |      0 |     1 | low      |
| D40 | The leading handle and detail header cells scroll away while the rest of the header stays sticky.                                           | packages/ui/src/components/DataGrid/DataGrid.module.css:64 (.handleCol and .detailCol)                                                     |    20 |      0 |     1 | low      |
