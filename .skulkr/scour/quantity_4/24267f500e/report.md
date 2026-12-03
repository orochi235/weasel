# quantity_4: saturation

Repeated blind reviews of the area `quantity_4` (7 files, 909 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.11. `skulkr scour report quantity_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $1.19 |    $0.24 |     3.0 |
|   2 | claude |        5 |   1 |        6 |   2 |   4 |        6.3 |    0.3 |     4.0% | $1.15 |    $0.39 |     3.5 |
|   3 | claude |        5 |   1 |        7 |   2 |   2 |        7.7 |    0.7 |     6.7% | $0.82 |    $0.45 |     2.7 |
|   4 | claude |        3 |   1 |        8 |   3 |   1 |        9.1 |    1.1 |    13.6% | $1.03 |    $0.52 |     3.7 |
|   5 | claude |        3 |   1 |        9 |   4 |   0 |       13.8 |    4.8 |    16.3% | $0.80 |    $0.55 |     2.8 |
|   6 | claude |        3 |   0 |        9 |   4 |   0 |       14.0 |    5.0 |    14.7% | $0.82 |    $0.65 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |        9 |       14.0 |    5.0 |    14.7% |       – |
| all sources | Chao2     |         7 |       11 |       23.9 |   12.9 |    21.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                                                               | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | snapToStep returns NaN for a positive fine step (1e-21) because the twenty-place cap rounds the scaled step to zero and stepsFrom divides 0/0 | packages/quantity/src/spin.ts:43 (snapToStep)                                                       |     – |      0 | low      |
| D2  | Scale bar length computed through an affine toRoot difference collapses to zero pixels when the scope's offset is large (1e16)                | packages/quantity/src/scaleBar.ts:56                                                                |     – |      0 | low      |
| D3  | QuantityView.to treats a value as base units when only its display names the unit, so the conversion comes out wrong                          | packages/quantity/src/view.ts:66 (QuantityView.to)                                                  |     1 |      5 | medium   |
| D4  | QuantityView.to keeps the old unit's spoken names after converting to a new unit                                                              | packages/quantity/src/view.ts:70 (QuantityView.to, `shown`)                                         |     1 |      1 | medium   |
| D5  | Catalog spellings resolve inside unit expressions but throw in unitScale and everywhere else                                                  | packages/quantity/src/unitExpr.ts:194 (resolveValue); packages/quantity/src/units.ts:45 (unitScale) |     1 |      3 | medium   |
| D6  | toneAt assigns NaN a tone when the `over` range has zero width                                                                                | packages/quantity/src/tones.ts:85 (placeOf)                                                         |     1 |      4 | low      |
| D7  | formatScoped throws a TypeError on an empty scope list, where resolveScoped accepts one                                                       | packages/quantity/src/scope.ts:69 (formatScoped)                                                    |     1 |      4 | low      |
| D8  | QuantityView.to rescales a unit display's accepts but not its tones, so the converted value is colored against stops in the old unit          | packages/quantity/src/view.ts:64 (QuantityView.to, `shown`)                                         |     2 |      4 | medium   |
| D9  | scopesOf loops forever when a scope's parent chain is cyclic                                                                                  | packages/quantity/src/scope.ts:85 (scopesOf)                                                        |     3 |      1 | low      |
| D10 | parseUnitExpr cannot tokenize a unit name containing `/` or a digit, though resolveUnit accepts such a name                                   | packages/quantity/src/unitExpr.ts:26 (TOKEN)                                                        |     4 |      1 | low      |
| D11 | formatUnit rounds halves on the binary floating-point value, so it disagrees with the `unit` display kind on everyday decimals                | packages/quantity/src/units.ts:107 (formatUnit)                                                     |     5 |      1 | low      |
