# ui.components.Properties.rows: saturation

Repeated blind reviews of the area `ui.components.Properties.rows` (39 files, 3148 lines) at the frozen commit
`f529fd7e62`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report ui.components.Properties.rows` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.30 |    $0.43 |     2.6 |
|   2 | claude |        2 |   1 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.83 |    $0.53 |     2.4 |
|   3 | claude |        2 |   1 |        5 |   4 |   0 |        9.0 |    4.0 |    42.9% | $1.12 |    $0.65 |     3.7 |
|   4 | claude |        2 |   0 |        5 |   3 |   1 |        6.1 |    1.1 |    27.3% | $1.25 |    $0.90 |     4.7 |
|   5 | claude |        2 |   1 |        6 |   3 |   2 |        7.8 |    1.8 |    20.5% | $0.85 |    $0.89 |     2.5 |
|   6 | codex  |        1 |   1 |        7 |   4 |   2 |       10.3 |    3.3 |    27.8% | $0.14 |    $0.78 |     0.1 |
|   7 | codex  |        6 |   6 |       13 |  10 |   2 |       34.4 |   21.4 |    52.1% | $0.30 |    $0.44 |     0.8 |
|   8 | codex  |       11 |   7 |       20 |  13 |   6 |       32.3 |   12.3 |    39.6% | $0.43 |    $0.31 |     1.6 |
|   9 | codex  |        9 |   6 |       26 |  18 |   5 |       54.8 |   28.8 |    44.3% | $0.39 |    $0.25 |     1.4 |
|  10 | codex  |        8 |   1 |       27 |  15 |   8 |       39.7 |   12.7 |    29.2% | $0.37 |    $0.26 |     1.2 |
|  11 | codex  |       10 |   1 |       28 |  14 |   6 |       42.8 |   14.8 |    23.0% | $0.43 |    $0.26 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       22 |       34.6 |   12.6 |    21.3% |       – |
| all sources    | Chao2     |        11 |       28 |       11.0 |  132.0 |    82.5% |       – |
| claude × codex | Chapman   |         – |       28 |      160.0 |  132.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                           | where                                                                                   | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A read-only number with an attaching unit (`°`, `%`) draws the glyph outside the readout's box, with no room reserved                                                            | packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)               |     1 |      2 |     0 | medium   |
| D2  | A nested row's focus opens the outer row's help as well                                                                                                                          | packages/ui/src/components/Properties/rowHelp.ts:73 (useRowHelp, onFocus)               |     1 |      1 |     0 | low      |
| D3  | An untitled collapsible panel with `twisty="folded"` cannot be folded with the pointer                                                                                           | packages/ui/src/components/Properties/PropertyPanel.tsx:66 (PropertyPanel)              |     1 |      4 |     0 | low      |
| D4  | A disabled inline row leaves a plain-text trailing readout undimmed, though the same row stacked dims it                                                                         | packages/ui/src/components/Properties/PropertyRow.tsx:170 (PropertyRow, tail)           |     2 |      2 |     0 | low      |
| D5  | A `toggle` boolean that is `unset` but holds a fallback value draws as pressed, with no unset cue                                                                                | packages/ui/src/components/Properties/fieldControls.tsx:73 (BooleanControl)             |     3 |      1 |     0 | low      |
| D6  | A read-only number field draws a word unit differently from how the editable field draws it                                                                                      | packages/ui/src/components/Properties/PropertyReadout.tsx:79 (NumberText)               |     5 |      1 |     0 | low      |
| D7  | Activating a link or button inside a React panel title also folds the panel, because the whole title is wrapped in a clickable span and the nested control's click bubbles to it | packages/ui/src/components/Properties/collapse.ts:74                                    |     6 |      0 |     1 | low      |
| D8  | A commit-only mixed slider keeps its mixed presentation during a drag                                                                                                            | packages/ui/src/components/Properties/useSliderEdits.ts:35 (useSliderEdits)             |     7 |      0 |     1 | medium   |
| D9  | Moving focus from a field to its reset keeps the field help active                                                                                                               | packages/ui/src/components/Properties/rowHelp.ts:100 (useRowHelp)                       |     7 |      0 |     4 | low      |
| D10 | A bare row error strips the enclosing field's accessible name                                                                                                                    | packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)                         |     7 |      0 |     5 | medium   |
| D11 | A collapsed subpanel leaves its description visible                                                                                                                              | packages/ui/src/components/Properties/Subpanel.tsx:78 (Subpanel)                        |     7 |      0 |     2 | low      |
| D12 | A color row can place its readout before its swatch                                                                                                                              | packages/ui/src/components/Properties/PropertyRow.variants.css:15 (color grid)          |     7 |      0 |     1 | low      |
| D13 | Row help can describe a disabled control instead of the tab stop                                                                                                                 | packages/ui/src/components/Properties/rowHelp.ts:72 (useRowHelp)                        |     7 |      0 |     5 | medium   |
| D14 | Row help leaves its description on the previous tab stop                                                                                                                         | packages/ui/src/components/Properties/rowHelp.ts:89 (useRowHelp)                        |     8 |      0 |     2 | medium   |
| D15 | A row's disabled scope misses an editable control in its readout                                                                                                                 | packages/ui/src/components/Properties/PropertyRow.tsx:176 (PropertyRow)                 |     8 |      0 |     2 | medium   |
| D16 | A color row's layout leaks into nested row labels                                                                                                                                | packages/ui/src/components/Properties/PropertyRow.variants.css:17 (.rowColor .rowLabel) |     8 |      0 |     3 | low      |
| D17 | A block row puts its readout beside the label at the right edge in RTL                                                                                                           | packages/ui/src/components/Properties/PropertyRow.css:108 (.readout)                    |     8 |      0 |     2 | low      |
| D18 | Textarea edits disagree with the documented Enter behavior                                                                                                                       | packages/ui/src/components/Properties/fieldTypes.ts:150 (PropertyStringFieldProps)      |     8 |      0 |     3 | low      |
| D19 | An off-grid stop can disagree with the linear slider thumb                                                                                                                       | packages/ui/src/components/Properties/sliderScale.ts:35 (trackPlace)                    |     8 |      0 |     3 | medium   |
| D20 | A focused slider readout freezes its text before any edit                                                                                                                        | packages/ui/src/components/Properties/useReadoutText.ts:71 (useReadoutText)             |     8 |      0 |     1 | medium   |
| D21 | Row help stays open when focus moves from the row's own field into a nested row                                                                                                  | packages/ui/src/components/Properties/rowHelp.ts:100 (useRowHelp)                       |     9 |      0 |     1 | medium   |
| D22 | The validation story leaves its native inputs without error semantics                                                                                                            | packages/ui/src/components/Properties/PropertyRow.stories.tsx:49 (WithError)            |     9 |      0 |     1 | low      |
| D23 | JSX units lose the suffix styling passed by readouts                                                                                                                             | packages/ui/src/components/Properties/unitSuffix.tsx:26 (UnitSuffix)                    |     9 |      0 |     1 | medium   |
| D24 | Adding an accessible name disconnects a custom row's explicit label target                                                                                                       | packages/ui/src/components/Properties/PropertyRow.tsx:172 (PropertyRow)                 |     9 |      0 |     1 | medium   |
| D25 | Escape delays the rollback of debounced string previews when there is no onCancel callback                                                                                       | packages/ui/src/components/Properties/fieldControls.tsx:146 (StringControl)             |     9 |      0 |     1 | medium   |
| D26 | Read-only numeric input applies a formatter that editing ignores                                                                                                                 | packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)               |     9 |      0 |     3 | low      |
| D27 | Three-state boolean props allow a clear callback the chosen control can never call                                                                                               | packages/ui/src/components/Properties/fieldTypes.ts:65 (PropertyBooleanFieldProps)      |    10 |      0 |     1 | low      |
| D28 | A second pointer pressing the slider replaces the stop tracking for the pointer actually dragging                                                                                | packages/ui/src/components/Properties/sliderStops.ts:76 (useTrackStops)                 |    11 |      0 |     1 | low      |
