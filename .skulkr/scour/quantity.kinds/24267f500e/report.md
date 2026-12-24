# quantity.kinds: saturation

Repeated blind reviews of the area `quantity.kinds` (5 files, 921 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report quantity.kinds` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.23 |        – |     0.1 |
|   2 | codex  |       11 |  11 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.43 |    $0.06 |     1.7 |
|   3 | codex  |       10 |   4 |       15 |   9 |   6 |       19.5 |    4.5 |    25.7% | $0.43 |    $0.07 |     1.3 |
|   4 | codex  |       11 |   2 |       17 |   7 |   5 |       20.7 |    3.7 |    14.8% | $0.43 |    $0.09 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       20.9 |    3.9 |    16.1% |       – |
| all sources | Chao2     |         5 |       17 |        4.0 |    3.9 |    16.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Duration formatting of a large finite value (Number.MAX_VALUE) overflows when scaled to tenths and renders Infinity/NaN components | packages/quantity/src/kinds/measure.ts:129                           |     1 |     1 | low      |
| D2  | Currency parsing silently keeps only the first amount in a pasted expression                                                       | packages/quantity/src/kinds/measure.ts:106 (currencyKind.parse)      |     2 |     2 | medium   |
| D3  | Duration formatting rounds a decimal half-second tie down at hundredth precision                                                   | packages/quantity/src/kinds/measure.ts:130 (hms)                     |     2 |     3 | medium   |
| D4  | Uppercase English locale tags suppress ordinal suffixes                                                                            | packages/quantity/src/kinds/numeral.ts:89 (ordinalKind.format)       |     2 |     3 | low      |
| D5  | Fixed decimal and maximum-decimal options can contradict one another                                                               | packages/quantity/src/kinds/plain.ts:8 (DecimalDisplay)              |     2 |     1 | low      |
| D6  | A fraction in Euler's constant cannot read a localized scientific exponent                                                         | packages/quantity/src/kinds/proportion.ts:238 (fractionKind.parse)   |     2 |     3 | medium   |
| D7  | Zoom rejects the Turkish format for a pasted percentage                                                                            | packages/quantity/src/kinds/proportion.ts:377 (zoomKind.parse)       |     2 |     3 | medium   |
| D8  | Percent parsing accepts a second percent sign on the opposite side                                                                 | packages/quantity/src/kinds/proportion.ts:50 (withoutPercentSign)    |     2 |     2 | low      |
| D9  | Significant-figure and decimal-place multiplier options can contradict one another                                                 | packages/quantity/src/kinds/proportion.ts:306 (MultiplierDisplay)    |     2 |     2 | low      |
| D10 | Diagonal fraction parsing can revisit the same whitespace quadratically                                                            | packages/quantity/src/kinds/proportion.ts:177 (parseFraction)        |     2 |     2 | medium   |
| D11 | Scientific MathML drops the minus sign in Arabic                                                                                   | packages/quantity/src/kinds/scientific.ts:86 (scientificKind.mathml) |     2 |     3 | medium   |
| D12 | Uppercase duration units change the meaning of fractional seconds                                                                  | packages/quantity/src/kinds/measure.ts:198 (secondsTyped)            |     2 |     1 | medium   |
| D13 | Bytes can show 1,000 kB at the megabyte promotion boundary                                                                         | packages/quantity/src/kinds/measure.ts:233 (byteScale)               |     3 |     2 | medium   |
| D14 | Compact notation can show an unscaled 1000 at its promotion boundary                                                               | packages/quantity/src/kinds/plain.ts:75 (compactKind.format)         |     3 |     1 | low      |
| D15 | Constant fractions multiply the whole part of a typed mixed number                                                                 | packages/quantity/src/kinds/proportion.ts:232 (fractionKind.parse)   |     3 |     1 | medium   |
| D16 | Scientific parsing rejects signed powers with an implicit mantissa                                                                 | packages/quantity/src/kinds/scientific.ts:51 (asENotation)           |     3 |     1 | low      |
| D17 | Decimal speech uses the English minus word in French                                                                               | packages/quantity/src/kinds/plain.ts:24 (decimalKind.speak)          |     4 |     1 | medium   |
| D18 | A unit display can reject its own formatted text when accepts lists only alternative units                                         | packages/quantity/src/kinds/measure.ts:72 (unitKind.parse)           |     4 |     1 | medium   |
