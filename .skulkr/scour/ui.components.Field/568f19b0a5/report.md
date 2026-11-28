# ui.components.Field: saturation

Repeated blind reviews of the area `ui.components.Field` (10 files, 576 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 10.4 known defects per thousand lines, at least 5. The next defect should cost about $1.29. `skulkr scour report ui.components.Field` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        6.3 |    2.3 |    36.0% | $1.00 |    $0.30 |     1.6 |
|   3 | claude |        3 |   1 |        5 |   3 |   1 |        8.0 |    3.0 |    28.1% | $0.84 |    $0.41 |     1.2 |
|   4 | claude |        2 |   1 |        6 |   4 |   1 |       12.0 |    6.0 |    34.3% | $0.66 |    $0.45 |     1.5 |
|   5 | claude |        3 |   0 |        6 |   3 |   1 |        9.6 |    3.6 |    19.8% | $0.41 |    $0.52 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        5 |        6.5 |    1.5 |    13.6% |       – |
| all sources    | Chao2     |         5 |        6 |        9.6 |    3.6 |    19.8% |       – |
| codex × claude | Chapman   |         – |        6 |        8.0 |    2.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                    | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Label htmlFor keeps the generated ID when the child supplies its own ID, so clicking the label does not focus the control           | packages/ui/src/components/Field/Field.tsx:63 (useFieldControl)          |     1 |     1 |      4 | medium   |
| D2  | A boolean true slot counts as content, rendering an empty error, marking a valid field invalid and adding an empty aria description | packages/ui/src/components/Field/fieldSemantics.tsx:125 (shows)          |     1 |     1 |      0 | low      |
| D3  | A control that names itself also loses the field's description and error wiring, not just its name                                  | packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl) |     2 |     0 |      1 | medium   |
| D4  | The output slot uses a different test for whether it has content than every other slot                                              | packages/ui/src/components/Field/Field.tsx:68 (Field)                    |     2 |     0 |      3 | low      |
| D5  | Clicking a Field's label around a Select opens the Select's popover                                                                 | packages/ui/src/components/Field/Field.tsx:61 (Field)                    |     3 |     0 |      1 | medium   |
| D6  | A row Field squeezes its label to zero width when its control fills the row (Input, NumberField, UnitField, Select, ComboBox)       | packages/ui/src/components/Field/Field.module.css:37 (.row .label)       |     4 |     0 |      2 | medium   |
