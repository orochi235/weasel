# ui.components.Properties.rows: saturation

Repeated blind reviews of the area `ui.components.Properties.rows` (36 files, 3148 lines) at the frozen commit
`f529fd7e62`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.57). The next defect should cost about $1.65. `skulkr scour report ui.components.Properties.rows` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        6 |        7.8 |    1.8 |    20.5% |       – |
| all sources | Chao2     |         5 |        6 |        5.0 |    1.8 |    20.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                         | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A read-only number with an attaching unit (`°`, `%`) draws the glyph outside the readout's box, with no room reserved | packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)     |     1 |      2 | medium   |
| D2  | A nested row's focus opens the outer row's help as well                                                               | packages/ui/src/components/Properties/rowHelp.ts:73 (useRowHelp, onFocus)     |     1 |      1 | low      |
| D3  | An untitled collapsible panel with `twisty="folded"` cannot be folded with the pointer                                | packages/ui/src/components/Properties/PropertyPanel.tsx:66 (PropertyPanel)    |     1 |      4 | low      |
| D4  | A disabled inline row leaves a plain-text trailing readout undimmed, though the same row stacked dims it              | packages/ui/src/components/Properties/PropertyRow.tsx:170 (PropertyRow, tail) |     2 |      2 | low      |
| D5  | A `toggle` boolean that is `unset` but holds a fallback value draws as pressed, with no unset cue                     | packages/ui/src/components/Properties/fieldControls.tsx:73 (BooleanControl)   |     3 |      1 | low      |
| D6  | A read-only number field draws a word unit differently from how the editable field draws it                           | packages/ui/src/components/Properties/PropertyReadout.tsx:79 (NumberText)     |     5 |      1 | low      |
