# ui.components.Field: saturation

Repeated blind reviews of the area `ui.components.Field` (10 files, 595 lines) at the frozen commit
`c06d1893cb`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.8%). The next defect should cost about $1.90. `skulkr scour report ui.components.Field` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.67 |    $0.33 |     1.8 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.72 |    $0.35 |     1.9 |
|   3 | claude |        2 |   2 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.57 |    $0.33 |     1.7 |
|   4 | claude |        2 |   1 |        7 |   5 |   2 |       11.7 |    4.7 |    43.9% | $0.56 |    $0.36 |     1.6 |
|   5 | claude |        2 |   1 |        8 |   5 |   3 |       11.3 |    3.3 |    35.0% | $0.62 |    $0.39 |     2.0 |
|   6 | claude |        1 |   0 |        8 |   4 |   4 |        9.7 |    1.7 |    23.8% | $0.68 |    $0.48 |     2.1 |
|   7 | claude |        2 |   2 |       10 |   6 |   4 |       13.9 |    3.9 |    35.1% | $0.91 |    $0.47 |     1.8 |
|   8 | claude |        2 |   0 |       10 |   5 |   4 |       12.7 |    2.7 |    25.4% | $0.51 |    $0.53 |     1.2 |
|   9 | claude |        2 |   2 |       12 |   7 |   4 |       17.4 |    5.4 |    34.0% | $0.52 |    $0.48 |     1.4 |
|  10 | claude |        1 |   1 |       13 |   8 |   4 |       20.2 |    7.2 |    37.9% | $0.57 |    $0.49 |     1.7 |
|  11 | claude |        3 |   0 |       13 |   5 |   7 |       14.6 |    1.6 |    17.8% | $0.68 |    $0.54 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        11 |       13 |       14.6 |    1.6 |    17.8% |       – |
| all sources | Chao2     |        11 |       13 |       14.6 |    1.6 |    17.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                                                                              | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A row Field with a description or error drops a fill-width control onto a line below its label                                                            | packages/ui/src/components/Field/Field.module.css:141 (`.row.footed`)                                                              |     1 |      2 | medium   |
| D2  | A Field's label click does nothing for a control that isn't a labelable element (Slider, custom `role` controls)                                          | packages/ui/src/components/Field/Field.tsx:65 (`Field` label `htmlFor`) and :87 (`focusButton`)                                    |     1 |      3 | low      |
| D3  | Once a control supplies its own id, the Field label's htmlFor still points at the Field's generated id, which no element has                              | packages/ui/src/components/Field/Field.tsx:64 (Field); packages/ui/src/components/Field/fieldSemantics.tsx:77-91 (useFieldControl) |     2 |      2 | low      |
| D4  | A kit control inside a Field that has an error draws its own empty error line in addition to the Field's                                                  | packages/ui/src/components/Field/fieldSlots.tsx:66 (FieldFoot); packages/ui/src/components/Field/racField.ts:24 (useRacField)      |     2 |      1 | low      |
| D5  | When one control releases its claimed id, the Field clears the label's target even though another control in the same field still claims one              | packages/ui/src/components/Field/fieldSemantics.tsx:91 (useFieldControl)                                                           |     3 |      1 | low      |
| D6  | Field's row-layout selectors are not scoped to its own parts, so they also style the label and foot of any control nested inside the Field                | packages/ui/src/components/Field/Field.module.css:40 (.row .label), :145 (.row.footed .below)                                      |     3 |      2 | low      |
| D7  | An empty aria-label counts as the control naming itself, so the field's label is dropped and the control ends up with no accessible name                  | packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)                                                           |     4 |      1 | low      |
| D8  | shows() counts an empty array as content, so an empty error list marks the field invalid                                                                  | packages/ui/src/components/Field/fieldSemantics.tsx:133 (shows)                                                                    |     5 |      2 | medium   |
| D9  | A group field's error never sets an invalid state, either for assistive tech or on screen                                                                 | packages/ui/src/components/Field/Field.tsx:63 (Field)                                                                              |     7 |      2 | medium   |
| D10 | When the control names itself, the Field still points its label's htmlFor at the generated id, which the control no longer carries                        | packages/ui/src/components/Field/Field.tsx:60 (Field); packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)    |     7 |      2 | low      |
| D11 | useRacField drops a control's explicit invalid={false}, so React Aria's own validation decides invalidity instead                                         | packages/ui/src/components/Field/racField.ts:24 (useRacField)                                                                      |     9 |      1 | low      |
| D12 | A self-naming control still receives the field's description, error and aria-invalid, contrary to the README's claim that it takes nothing from the field | packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)                                                           |     9 |      1 | low      |
| D13 | A row Field's label can no longer shrink or wrap, so a long label squeezes its control to zero width                                                      | packages/ui/src/components/Field/Field.module.css:39 (.row .label)                                                                 |    10 |      2 | medium   |
