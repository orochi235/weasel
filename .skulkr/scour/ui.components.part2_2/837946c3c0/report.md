# ui.components.part2_2: saturation

Repeated blind reviews of the area `ui.components.part2_2` (18 files, 1250 lines) at the frozen commit
`837946c3c0`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.82. `skulkr scour report ui.components.part2_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         7 |       14 |       20.9 |    6.9 |    27.4% |       – |
| all sources | Chao2     |         7 |       14 |        7.0 |    6.9 |    27.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                                                                               | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A drop at the end of a grid whose last row is expanded draws its line between that row and its detail row                       | packages/ui/src/components/DataGrid/DataGridRow.tsx:60 (DataGridRow)                                                                |     1 |      4 | low      |
| D2  | A dragged expanded row dims, but its detail row stays at full opacity                                                           | packages/ui/src/components/DataGrid/DataGridRow.tsx:115 (DataGridRow)                                                               |     1 |      1 | low      |
| D3  | A disabled grid's activatable rows still light up on hover                                                                      | packages/ui/src/components/DataGrid/DataGrid.module.css:96 (.clickable:hover > td)                                                  |     1 |      1 | low      |
| D4  | Grid cells are hard-aligned `left`, so in a right-to-left layout text sits on the wrong side while numeric columns follow `end` | packages/ui/src/components/DataGrid/DataGrid.module.css:16 (.table th, .table td)                                                   |     1 |      5 | low      |
| D5  | The palette's combobox points `aria-controls` at a listbox that is not rendered                                                 | packages/ui/src/components/CommandPalette/CommandPalette.tsx:235 (CommandPalette)                                                   |     1 |      1 | low      |
| D6  | Keyboard navigation that scrolls the palette list hands the highlight to whatever row lands under a resting pointer             | packages/ui/src/components/CommandPalette/CommandPalette.tsx:122 (PaletteRow onMouseEnter), :76 (PaletteList scroll effect)         |     2 |      2 | medium   |
| D7  | A renderDetail returning false or '' still renders an empty expanded detail row                                                 | packages/ui/src/components/DataGrid/DataGridRow.tsx:63 and :121 (DataGridRow)                                                       |     2 |      2 | low      |
| D8  | A sorted column changed to sortable: false keeps its sort and arrow with no way to clear them                                   | packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid sort state), packages/ui/src/components/DataGrid/DataGridHead.tsx:24 |     2 |      1 | low      |
| D9  | DataGridRow's own control-click selector disagrees with gestures' CONTROL_SELECTOR, so some clicks are classified differently   | packages/ui/src/components/DataGrid/DataGridRow.tsx:11 (WIDGET_ROLES / INTERACTIVE / fromControl)                                   |     3 |      1 | low      |
| D10 | The palette's settings dialog titles a variant entry differently from the row that opened it                                    | packages/ui/src/components/CommandPalette/CommandPalette.tsx:205 (CommandPalette, PrefsDialog title)                                |     3 |      2 | low      |
| D11 | DataGrid computes a drag ghost on every pointer move but never draws it                                                         | packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid)                                                                     |     4 |      2 | low      |
| D12 | An empty-string kind produces a selection summary like "3 s selected"                                                           | packages/ui/src/components/CommandPalette/selectionSummary.ts:23 (describeSelection)                                                |     4 |      1 | low      |
| D13 | When a new query leaves the highlight index unchanged, the palette list does not scroll back to the highlighted row             | packages/ui/src/components/CommandPalette/CommandPalette.tsx:78 (PaletteList effect)                                                |     5 |      1 | low      |
| D14 | A highlight picked before a registry re-read keeps its index and lands on a different entry                                     | packages/ui/src/components/CommandPalette/CommandPalette.tsx:165 (CommandPalette, `picked` clamp)                                   |     6 |      1 | low      |
