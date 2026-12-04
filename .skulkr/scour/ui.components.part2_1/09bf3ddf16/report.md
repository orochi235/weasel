# ui.components.part2_1: saturation

Repeated blind reviews of the area `ui.components.part2_1` (15 files, 1063 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.68. `skulkr scour report ui.components.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.81 |    $0.81 |     2.0 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.71 |    $0.76 |     2.6 |
|   3 | claude |        2 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.78 |    $0.77 |     2.7 |
|   4 | claude |        2 |   1 |        4 |   2 |   2 |        4.8 |    0.8 |    20.0% | $0.49 |    $0.70 |     1.9 |
|   5 | claude |        4 |   3 |        7 |   5 |   1 |       11.0 |    4.0 |    45.5% | $1.14 |    $0.56 |     2.9 |
|   6 | claude |        1 |   0 |        7 |   4 |   2 |       10.3 |    3.3 |    30.3% | $0.56 |    $0.64 |     2.3 |
|   7 | claude |        1 |   1 |        8 |   5 |   2 |       13.4 |    5.4 |    36.8% | $0.62 |    $0.64 |     2.0 |
|   8 | claude |        2 |   1 |        9 |   6 |   1 |       15.6 |    6.6 |    40.9% | $0.70 |    $0.64 |     2.2 |
|   9 | claude |        2 |   1 |       10 |   6 |   2 |       18.0 |    8.0 |    34.6% | $0.59 |    $0.64 |     1.9 |
|  10 | claude |        3 |   1 |       11 |   6 |   2 |       19.1 |    8.1 |    29.4% | $0.88 |    $0.66 |     3.9 |
|  11 | claude |        2 |   0 |       11 |   5 |   3 |       14.8 |    3.8 |    21.3% | $0.78 |    $0.73 |     2.5 |
|  12 | claude |        2 |   0 |       11 |   5 |   2 |       16.7 |    5.7 |    20.3% | $0.87 |    $0.81 |     3.3 |
|  13 | claude |        1 |   0 |       11 |   5 |   1 |       15.6 |    4.6 |    20.2% | $0.69 |    $0.87 |     2.7 |
|  14 | claude |        1 |   1 |       12 |   6 |   1 |       19.0 |    7.0 |    23.4% | $0.80 |    $0.87 |     8.2 |
|  15 | claude |        3 |   1 |       13 |   7 |   1 |       22.8 |    9.8 |    24.5% | $0.64 |    $0.85 |     3.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        15 |       13 |       22.8 |    9.8 |    24.5% |       – |
| all sources | Chao2     |        15 |       13 |       15.0 |    9.8 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                                              | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Tab on a highlighted held (disabled) ComboBox option selects it; only Enter is guarded                                                                           | packages/ui/src/components/ComboBox/ComboBox.tsx:228 (ComboBoxFrame onKeyDownCapture)                              |     1 |      4 | medium   |
| D2  | A load that rejects with undefined shows no error, because ComboBox treats an undefined loadError as no error                                                    | packages/ui/src/components/ComboBox/ComboBox.tsx:117 (ComboBox, loadError = null default)                          |     2 |      5 | low      |
| D3  | A read-only or reason-held ComboBox with allowsCustomValue still commits its typed text on Enter                                                                 | packages/ui/src/components/ComboBox/ComboBox.tsx:245 (ComboBoxFrame onKeyDownCapture)                              |     3 |      3 | medium   |
| D4  | Clicking the already-selected option commits nothing, while pressing Enter on the same option does commit                                                        | packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox onSelectionChange) / :248 (repickRef path)          |     4 |      4 | medium   |
| D5  | Tab with no option highlighted reports a spurious option commit when selectedKey and inputValue are both controlled                                              | packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture) and :151 (onSelectionChange) |     5 |      3 | medium   |
| D6  | Tab commits a highlighted option to onCommit but never commits typed text, and onCommit docs cover neither case                                                  | packages/ui/src/components/ComboBox/ComboBox.tsx:219 (ComboBoxFrame onKeyDownCapture); docs at :80                 |     5 |      1 | low      |
| D7  | A width='fit' ComboBox widens while loading, displacing its neighbors                                                                                            | packages/ui/src/components/ComboBox/ComboBox.module.css:107 (.fit .frame:has(input[aria-busy='true'])::after)      |     5 |      1 | low      |
| D8  | ComboBoxItem derives no textValue from a numeric label, unlike SelectItem, so numeric options neither filter nor fill the input                                  | packages/ui/src/components/ComboBox/ComboBox.tsx:298 (ComboBoxItem)                                                |     7 |      2 | medium   |
| D9  | While the first load is in flight, the open list shows emptyLabel ("No matches") instead of a loading state                                                      | packages/ui/src/components/ComboBox/ComboBox.tsx:175 (ComboBox, renderEmptyState)                                  |     8 |      1 | low      |
| D10 | width='fit' sizes the ComboBox to each option's rendered label, but the input shows the option's textValue, so the fitted width doesn't match the displayed text | packages/ui/src/components/ComboBox/ComboBox.tsx:163 (ComboBox, FitSizer call)                                     |     9 |      1 | low      |
| D11 | Canceling an opacity drag passes onInput a percent-rounded alpha instead of the color the drag started from                                                      | packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField, OpacityRange onInput/onCancel)               |    10 |      1 | low      |
| D12 | AsyncOptions story's load uses the picked option's label as the next query, so the list empties after a pick                                                     | packages/ui/src/components/ComboBox/ComboBox.stories.tsx:107 (AsyncOptions load)                                   |    14 |      1 | low      |
| D13 | With alpha={false}, the first pick drops the alpha of a held color                                                                                               | packages/ui/src/components/ColorField/ColorField.tsx:79 (compose / pickRgb)                                        |    15 |      1 | low      |
