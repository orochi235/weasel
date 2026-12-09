# ui.components.part2_1: saturation

Repeated blind reviews of the area `ui.components.part2_1` (15 files, 1063 lines) at the frozen commit
`09bf3ddf16`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report ui.components.part2_1` rewrites this file from the ledger.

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
|  16 | codex  |        1 |   1 |       14 |   8 |   1 |       27.1 |   13.1 |    27.1% | $0.01 |    $0.79 |     0.1 |
|  17 | codex  |        9 |   9 |       23 |  17 |   1 |       87.0 |   64.0 |    44.4% | $0.25 |    $0.49 |     1.9 |
|  18 | codex  |       11 |   5 |       28 |  16 |   7 |       45.3 |   17.3 |    31.1% | $0.29 |    $0.41 |     1.9 |
|  19 | codex  |        9 |   1 |       29 |  13 |   7 |       40.4 |   11.4 |    21.1% | $0.32 |    $0.41 |     2.1 |
|  20 | codex  |       14 |   5 |       34 |  17 |   4 |       68.3 |   34.3 |    23.0% | $0.41 |    $0.36 |     3.0 |
|  21 | codex  |       10 |   1 |       35 |  17 |   3 |       80.9 |   45.9 |    20.4% | $0.22 |    $0.36 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       22 |       42.8 |   20.8 |    17.1% |       – |
| all sources    | Chao2     |        21 |       35 |       21.0 |  286.0 |    89.1% |       – |
| claude × codex | Chapman   |         – |       35 |      321.0 |  286.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                                              | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Tab on a highlighted held (disabled) ComboBox option selects it; only Enter is guarded                                                                           | packages/ui/src/components/ComboBox/ComboBox.tsx:228 (ComboBoxFrame onKeyDownCapture)                              |     1 |      4 |     0 | medium   |
| D2  | A load that rejects with undefined shows no error, because ComboBox treats an undefined loadError as no error                                                    | packages/ui/src/components/ComboBox/ComboBox.tsx:117 (ComboBox, loadError = null default)                          |     2 |      5 |     0 | low      |
| D3  | A read-only or reason-held ComboBox with allowsCustomValue still commits its typed text on Enter                                                                 | packages/ui/src/components/ComboBox/ComboBox.tsx:245 (ComboBoxFrame onKeyDownCapture)                              |     3 |      3 |     0 | medium   |
| D4  | Clicking the already-selected option commits nothing, while pressing Enter on the same option does commit                                                        | packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox onSelectionChange) / :248 (repickRef path)          |     4 |      4 |     0 | medium   |
| D5  | Tab with no option highlighted reports a spurious option commit when selectedKey and inputValue are both controlled                                              | packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture) and :151 (onSelectionChange) |     5 |      3 |     0 | medium   |
| D6  | Tab commits a highlighted option to onCommit but never commits typed text, and onCommit docs cover neither case                                                  | packages/ui/src/components/ComboBox/ComboBox.tsx:219 (ComboBoxFrame onKeyDownCapture); docs at :80                 |     5 |      1 |     0 | low      |
| D7  | A width='fit' ComboBox widens while loading, displacing its neighbors                                                                                            | packages/ui/src/components/ComboBox/ComboBox.module.css:107 (.fit .frame:has(input[aria-busy='true'])::after)      |     5 |      1 |     0 | low      |
| D8  | ComboBoxItem derives no textValue from a numeric label, unlike SelectItem, so numeric options neither filter nor fill the input                                  | packages/ui/src/components/ComboBox/ComboBox.tsx:298 (ComboBoxItem)                                                |     7 |      2 |     0 | medium   |
| D9  | While the first load is in flight, the open list shows emptyLabel ("No matches") instead of a loading state                                                      | packages/ui/src/components/ComboBox/ComboBox.tsx:175 (ComboBox, renderEmptyState)                                  |     8 |      1 |     0 | low      |
| D10 | width='fit' sizes the ComboBox to each option's rendered label, but the input shows the option's textValue, so the fitted width doesn't match the displayed text | packages/ui/src/components/ComboBox/ComboBox.tsx:163 (ComboBox, FitSizer call)                                     |     9 |      1 |     0 | low      |
| D11 | Canceling an opacity drag passes onInput a percent-rounded alpha instead of the color the drag started from                                                      | packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField, OpacityRange onInput/onCancel)               |    10 |      1 |     0 | low      |
| D12 | AsyncOptions story's load uses the picked option's label as the next query, so the list empties after a pick                                                     | packages/ui/src/components/ComboBox/ComboBox.stories.tsx:107 (AsyncOptions load)                                   |    14 |      1 |     0 | low      |
| D13 | With alpha={false}, the first pick drops the alpha of a held color                                                                                               | packages/ui/src/components/ColorField/ColorField.tsx:79 (compose / pickRgb)                                        |    15 |      1 |     0 | low      |
| D14 | ComboBox drops an empty custom text commit on Enter when no option is focused.                                                                                   | packages/ui/src/components/ComboBox/ComboBox.tsx:254 (ComboBoxFrame onKeyDownCapture)                              |    16 |      0 |     1 | low      |
| D15 | A pending color pick can commit after the field becomes read-only                                                                                                | packages/ui/src/components/ColorField/ColorField.tsx:113 (ColorField)                                              |    17 |      0 |     3 | medium   |
| D16 | The color conversion comment incorrectly lists OKLCH as falling back to black                                                                                    | packages/ui/src/components/ColorField/ColorField.tsx:49 (hex8Of)                                                   |    17 |      0 |     3 | low      |
| D17 | The wrapper discards React Aria's defaultFilter prop                                                                                                             | packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)                                                    |    17 |      0 |     5 | medium   |
| D18 | The fit-width loading spinner overlaps the input text in right-to-left layouts                                                                                   | packages/ui/src/components/ComboBox/ComboBox.module.css:115 (.fit .frame input[aria-busy='true'])                  |    17 |      0 |     5 | medium   |
| D19 | An explicit empty-collection setting hides asynchronous errors                                                                                                   | packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox)                                                    |    17 |      0 |     3 | medium   |
| D20 | Number and string option keys can collide during reconciliation                                                                                                  | packages/ui/src/components/ComboBox/ComboBox.tsx:181 (ComboBox)                                                    |    17 |      0 |     2 | low      |
| D21 | The Open command palette story starts with no commands                                                                                                           | packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx:34 (Demo)                                     |    17 |      0 |     4 | medium   |
| D22 | Long disabled reasons can consume the entire command row                                                                                                         | packages/ui/src/components/CommandPalette/CommandPalette.module.css:81 (.reason)                                   |    17 |      0 |     5 | medium   |
| D23 | The FitWidth comparison overflows narrow story previews                                                                                                          | packages/ui/src/components/ComboBox/ComboBox.stories.module.css:5 (.rows)                                          |    17 |      0 |     4 | low      |
| D24 | Resolving a mixed color during live preview changes the picker commit.                                                                                           | packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)                                               |    18 |      0 |     4 | medium   |
| D25 | A picker preview can cancel a real mixed-to-black edit.                                                                                                          | packages/ui/src/components/ColorField/ColorField.tsx:105 (ColorField)                                              |    18 |      0 |     1 | medium   |
| D26 | Removing a color field during a picker preview leaves the preview active.                                                                                        | packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)                                              |    18 |      0 |     4 | medium   |
| D27 | The dropdown divider appears at the outside edge in right-to-left fields.                                                                                        | packages/ui/src/components/ComboBox/ComboBox.module.css:49 (.openButton)                                           |    18 |      0 |     1 | low      |
| D28 | A read-only color swatch still exposes an enabled native input.                                                                                                  | packages/ui/src/components/ColorField/ColorField.tsx:92 (ColorField)                                               |    18 |      0 |     2 | medium   |
| D29 | The fit-width ComboBox input extends into the trigger's grid cell.                                                                                               | packages/ui/src/components/ComboBox/ComboBox.module.css:93 (.fit input)                                            |    19 |      0 |     1 | medium   |
| D30 | Resetting a form reports its default ComboBox option as a user pick.                                                                                             | packages/ui/src/components/ComboBox/ComboBox.tsx:152 (ComboBox)                                                    |    20 |      0 |     1 | medium   |
| D31 | Safari's composition-ending Enter can select a highlighted ComboBox option.                                                                                      | packages/ui/src/components/ComboBox/ComboBox.tsx:232 (ComboBoxFrame)                                               |    20 |      0 |     1 | medium   |
| D32 | Modified or repeated Enter can emit a ComboBox commit that React Aria skipped.                                                                                   | packages/ui/src/components/ComboBox/ComboBox.tsx:238 (ComboBoxFrame)                                               |    20 |      0 |     1 | medium   |
| D33 | The ComboBox repick fallback reports an option commit for an action row.                                                                                         | packages/ui/src/components/ComboBox/ComboBox.tsx:248 (ComboBoxFrame)                                               |    20 |      0 |     1 | low      |
| D34 | Fit-width ComboBox renders section items outside their collection and throws.                                                                                    | packages/ui/src/components/ComboBox/ComboBox.tsx:168 (ComboBox)                                                    |    20 |      0 |     1 | medium   |
| D35 | The picker close listener stays attached to the old input when the hook's ref target changes.                                                                    | packages/ui/src/components/ColorField/usePickerClose.ts:15 (usePickerClose)                                        |    21 |      0 |     1 | low      |
