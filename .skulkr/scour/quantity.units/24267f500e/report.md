# quantity.units: saturation

Repeated blind reviews of the area `quantity.units` (7 files, 909 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.48. `skulkr scour report quantity.units` rewrites this file from the ledger.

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
|   7 | claude |        1 |   1 |       10 |   5 |   0 |       18.6 |    8.6 |    18.5% | $1.24 |    $0.70 |     3.1 |
|   8 | claude |        1 |   1 |       11 |   6 |   0 |       24.1 |   13.1 |    21.8% | $1.26 |    $0.76 |     4.5 |
|   9 | claude |        4 |   4 |       15 |  10 |   0 |       55.0 |   40.0 |    32.4% | $1.22 |    $0.64 |     4.3 |
|  10 | claude |        2 |   0 |       15 |   9 |   1 |       31.2 |   16.2 |    27.4% | $0.94 |    $0.70 |     3.3 |
|  11 | claude |        2 |   2 |       17 |  11 |   1 |       42.0 |   25.0 |    31.8% | $2.00 |    $0.73 |     5.7 |
|  12 | claude |        2 |   0 |       17 |  11 |   1 |       42.2 |   25.2 |    30.1% | $1.34 |    $0.81 |     5.0 |
|  13 | claude |        3 |   2 |       19 |  13 |   1 |       55.0 |   36.0 |    32.9% | $1.28 |    $0.79 |     5.0 |
|  14 | claude |        4 |   1 |       20 |  12 |   3 |       42.3 |   22.3 |    26.9% | $0.87 |    $0.80 |     3.2 |
|  15 | claude |        2 |   1 |       21 |  13 |   3 |       47.3 |   26.3 |    28.0% | $1.96 |    $0.85 |     5.9 |
|  16 | claude |        1 |   0 |       21 |  13 |   3 |       47.4 |   26.4 |    27.4% | $0.88 |    $0.90 |     3.2 |
|  17 | claude |        3 |   2 |       23 |  14 |   4 |       46.1 |   23.1 |    27.6% | $1.57 |    $0.89 |     5.7 |
|  18 | claude |        2 |   0 |       23 |  14 |   3 |       53.9 |   30.9 |    26.8% | $0.73 |    $0.92 |     2.7 |
|  19 | claude |        1 |   1 |       24 |  15 |   3 |       59.5 |   35.5 |    28.2% | $1.01 |    $0.92 |     3.8 |
|  20 | claude |        3 |   1 |       25 |  15 |   3 |       60.6 |   35.6 |    26.7% | $1.26 |    $0.93 |     4.8 |
|  21 | claude |        2 |   1 |       26 |  15 |   4 |       52.8 |   26.8 |    25.6% | $0.93 |    $0.93 |     3.6 |
|  22 | claude |        3 |   1 |       27 |  16 |   4 |       57.5 |   30.5 |    26.0% | $1.14 |    $0.94 |     4.3 |
|  23 | claude |        1 |   0 |       27 |  16 |   4 |       57.6 |   30.6 |    25.6% | $1.44 |    $1.00 |     5.3 |
|  24 | claude |        2 |   0 |       27 |  16 |   4 |       57.7 |   30.7 |    24.9% | $0.89 |    $1.03 |     3.2 |
|  25 | codex  |        1 |   0 |       27 |  15 |   5 |       48.6 |   21.6 |    22.8% | $0.02 |    $1.03 |     0.2 |
|  26 | codex  |       11 |   8 |       35 |  21 |   6 |       70.3 |   35.3 |    27.4% | $0.23 |    $0.80 |     2.1 |
|  27 | codex  |       12 |   3 |       38 |  18 |  11 |       52.2 |   14.2 |    19.8% | $0.29 |    $0.75 |     2.3 |
|  28 | codex  |       14 |   6 |       44 |  23 |   8 |       75.9 |   31.9 |    22.2% | $0.27 |    $0.65 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       24 |       72.0 |   48.0 |    38.9% |       – |
| all sources    | Chao2     |        29 |       46 |       28.0 |   40.5 |    46.8% |       – |
| claude × codex | Chapman   |         – |       44 |       86.5 |   42.5 |        – |       7 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                               | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | snapToStep returns NaN for a positive fine step (1e-21) because the twenty-place cap rounds the scaled step to zero and stepsFrom divides 0/0                                       | packages/quantity/src/spin.ts:43 (snapToStep)                                                       |     – |      0 |     0 | low      |
| D2  | Scale bar length computed through an affine toRoot difference collapses to zero pixels when the scope's offset is large (1e16)                                                      | packages/quantity/src/scaleBar.ts:56                                                                |     – |      0 |     0 | low      |
| D3  | QuantityView.to treats a value as base units when only its display names the unit, so the conversion comes out wrong                                                                | packages/quantity/src/view.ts:66 (QuantityView.to)                                                  |     1 |     10 |     0 | medium   |
| D4  | QuantityView.to keeps the old unit's spoken names after converting to a new unit                                                                                                    | packages/quantity/src/view.ts:70 (QuantityView.to, `shown`)                                         |     1 |      1 |     0 | medium   |
| D5  | Catalog spellings resolve inside unit expressions but throw in unitScale and everywhere else                                                                                        | packages/quantity/src/unitExpr.ts:194 (resolveValue); packages/quantity/src/units.ts:45 (unitScale) |     1 |      3 |     0 | medium   |
| D6  | toneAt assigns NaN a tone when the `over` range has zero width                                                                                                                      | packages/quantity/src/tones.ts:85 (placeOf)                                                         |     1 |      4 |     0 | low      |
| D7  | formatScoped throws a TypeError on an empty scope list, where resolveScoped accepts one                                                                                             | packages/quantity/src/scope.ts:69 (formatScoped)                                                    |     1 |      9 |     0 | low      |
| D8  | QuantityView.to rescales a unit display's accepts but not its tones, so the converted value is colored against stops in the old unit                                                | packages/quantity/src/view.ts:64 (QuantityView.to, `shown`)                                         |     2 |      4 |     0 | medium   |
| D9  | scopesOf loops forever when a scope's parent chain is cyclic                                                                                                                        | packages/quantity/src/scope.ts:85 (scopesOf)                                                        |     3 |      1 |     0 | low      |
| D10 | parseUnitExpr cannot tokenize a unit name containing `/` or a digit, though resolveUnit accepts such a name                                                                         | packages/quantity/src/unitExpr.ts:26 (TOKEN)                                                        |     4 |      1 |     0 | low      |
| D11 | formatUnit rounds halves on the binary floating-point value, so it disagrees with the `unit` display kind on everyday decimals                                                      | packages/quantity/src/units.ts:107 (formatUnit)                                                     |     5 |      1 |     1 | low      |
| D12 | A blended ramp whose first stop starts at -Infinity colors every value in the first band NaN                                                                                        | packages/quantity/src/tones.ts:64 (toneAt)                                                          |     7 |      1 |     0 | low      |
| D13 | snapToStep returns NaN for any value when `origin` is an infinite bound                                                                                                             | packages/quantity/src/spin.ts:29 (snapToStep), packages/quantity/src/spin.ts:42 (stepsFrom)         |     8 |      1 |     0 | low      |
| D14 | QuantityView.to leaves a converted unit display unable to parse its own formatted text when accepts lacks the target unit                                                           | packages/quantity/src/view.ts:80 (QuantityView.to, `shown`)                                         |     9 |      2 |     3 | medium   |
| D15 | A spin step keeps the binary noise in `from`, so spinKey from a computed value never lands on the step grid                                                                         | packages/quantity/src/spin.ts:96 (finiteSpin, `by`)                                                 |     9 |      1 |     0 | low      |
| D16 | parseUnitExpr cannot read exponent notation: `1e3mm` throws or resolves as unit `e`                                                                                                 | packages/quantity/src/unitExpr.ts:27 (TOKEN)                                                        |     9 |      2 |     0 | low      |
| D17 | formatUnit writes a non-finite value as `Infinityin` / `NaNmm`                                                                                                                      | packages/quantity/src/units.ts:136 (formatUnit)                                                     |     9 |      1 |     0 | low      |
| D18 | scaleBar's label rounds a caller-given length to three decimal places, so a 1/16 in bar is labeled `0.063in`                                                                        | packages/quantity/src/scaleBar.ts:25 (LENGTH), used at :67 (scaleBar)                               |    11 |      4 |     1 | low      |
| D19 | unitExpr resolves `%` against `percentOf` but not `percent`, which is the catalog's name for the same unit                                                                          | packages/quantity/src/unitExpr.ts:208 (resolveValue)                                                |    11 |      1 |     0 | low      |
| D20 | scaleBar tests for a whole number of a unit with an absolute 1e-9 tolerance, so a large count of a non-power-of-ten unit fails the test and the label falls back to an awkward unit | packages/quantity/src/scaleBar.ts:64 (scaleBar)                                                     |    13 |      2 |     0 | low      |
| D21 | resolveScoped adds every scope's offset even when resolving a size, though scopesOf documents offsets as applying only to values that position a node                               | packages/quantity/src/scope.ts:59 (resolveScoped)                                                   |    13 |      5 |     1 | medium   |
| D22 | Resolving a stored UnitExpr nested deeper than MAX_DEPTH overflows the stack instead of throwing the depth error                                                                    | packages/quantity/src/unitExpr.ts:184 (resolveNode)                                                 |    14 |      1 |     0 | low      |
| D23 | QuantityView.to converts through the base unit, so an offset unit loses precision and converting to the same unit changes the value                                                 | packages/quantity/src/view.ts:72 (QuantityView.to, `convert`)                                       |    15 |      1 |     3 | medium   |
| D24 | parseUnitExpr throws on a trailing decimal point (`5.`, `5.ft`) that parseNumber accepts                                                                                            | packages/quantity/src/unitExpr.ts:26 (TOKEN)                                                        |    17 |      1 |     0 | low      |
| D25 | A spin key on a step finer than 1e-20 rounds the sum to 0 because its decimal places are capped at 20                                                                               | packages/quantity/src/spin.ts:93 (finiteSpin, `by`)                                                 |    17 |      1 |     1 | low      |
| D26 | parseUnitExpr parses an imperial fraction like `3/4in` as `3 / (4in)`, so resolving it throws                                                                                       | packages/quantity/src/unitExpr.ts:129 (parseUnitExpr, `product`/`primary`)                          |    19 |      2 |     0 | medium   |
| D27 | parseUnitExpr tokenizes a decimal comma as a unit named `,` instead of reading it as a decimal separator                                                                            | packages/quantity/src/unitExpr.ts:27 (TOKEN), :43 (tokenize)                                        |    20 |      1 |     0 | low      |
| D28 | spinKey from NaN returns NaN while canSpin reports the value spinnable, so an arrow key on an empty value never recovers                                                            | packages/quantity/src/spin.ts:96 (finiteSpin `by`), packages/quantity/src/spin.ts:73 (canSpin)      |    21 |      1 |     1 | low      |
| D29 | formatUnit returns "NaN" for a fractional `places` and throws a bare RangeError for a negative one                                                                                  | packages/quantity/src/units.ts:131 (formatUnit)                                                     |    22 |      1 |     0 | low      |
| D30 | Rounding a default scale-bar length can make it exceed the pixel limit.                                                                                                             | packages/quantity/src/scaleBar.ts:93 (longestNice)                                                  |    26 |      0 |     3 | low      |
| D31 | A value at a decimal tone boundary can receive the preceding band's color and name.                                                                                                 | packages/quantity/src/tones.ts:93 (placeOf)                                                         |    26 |      0 |     3 | medium   |
| D32 | A tagged scale-bar length incorrectly includes the unit's origin offset.                                                                                                            | packages/quantity/src/scaleBar.ts:66 (scaleBar)                                                     |    26 |      0 |     3 | medium   |
| D33 | Step snapping can round in the wrong direction when the origin makes the scaled integers unsafe.                                                                                    | packages/quantity/src/spin.ts:44 (stepsFrom)                                                        |    26 |      0 |     1 | low      |
| D34 | Division written without spaces fails to parse when the divisor uses scientific notation.                                                                                           | packages/quantity/src/unitExpr.ts:53 (tokenize)                                                     |    26 |      0 |     1 | medium   |
| D35 | A cycle on the left side of a stored expression makes the resolver's stack array grow without bound.                                                                                | packages/quantity/src/unitExpr.ts:203 (resolveNode)                                                 |    26 |      0 |     2 | low      |
| D36 | An exponent-shaped custom unit name is silently interpreted as a power of ten.                                                                                                      | packages/quantity/src/unitExpr.ts:27 (tokenize)                                                     |    26 |      0 |     2 | low      |
| D37 | Decimal formatting can render a finite value as Infinity.                                                                                                                           | packages/quantity/src/units.ts:140 (formatUnit)                                                     |    26 |      0 |     3 | low      |
| D38 | A fraction can evaluate to zero when its denominator overflows before division.                                                                                                     | packages/quantity/src/unitExpr.ts:54 (tokenize)                                                     |    27 |      0 |     1 | low      |
| D39 | A normalized tone ramp fails to assign a tone to positive infinity at its upper endpoint.                                                                                           | packages/quantity/src/tones.ts:93 (placeOf)                                                         |    27 |      0 |     1 | low      |
| D40 | Expression resolution can miss an intermediate overflow when a later division produces a finite result.                                                                             | packages/quantity/src/unitExpr.ts:261 (resolveUnitExpr)                                             |    27 |      0 |     1 | low      |
| D41 | An arrow key can step past a finite value's out-of-range bound when that bound is infinite.                                                                                         | packages/quantity/src/spin.ts:64 (spinKey)                                                          |    28 |      0 |     1 | medium   |
| D42 | A finite value can receive no tone when its tone range is unbounded.                                                                                                                | packages/quantity/src/tones.ts:93 (placeOf)                                                         |    28 |      0 |     1 | low      |
| D43 | Converting a view to an equivalent unit spelling clears its custom spoken names.                                                                                                    | packages/quantity/src/view.ts:82 (QuantityView.to)                                                  |    28 |      0 |     1 | low      |
| D44 | Converting to a unit that reverses the axis can change the tone assigned to the same amount.                                                                                        | packages/quantity/src/view.ts:76 (QuantityView.to)                                                  |    28 |      0 |     1 | low      |
| D45 | Compact fractions fail to parse when followed by a known unit whose name starts with an operator.                                                                                   | packages/quantity/src/unitExpr.ts:29 (tokenize)                                                     |    28 |      0 |     1 | low      |
| D46 | Step snapping can return infinity for a finite input.                                                                                                                               | packages/quantity/src/spin.ts:43 (stepsFrom)                                                        |    28 |      0 |     1 | low      |
