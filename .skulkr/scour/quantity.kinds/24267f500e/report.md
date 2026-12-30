# quantity.kinds: saturation

Repeated blind reviews of the area `quantity.kinds` (5 files, 921 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D41 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.44. `skulkr ledger report quantity.kinds` rewrites this file from the ledger.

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
|   5 | codex  |        4 |   4 |       21 |  11 |   5 |       30.7 |    9.7 |    24.9% | $0.31 |    $0.09 |     1.4 |
|   6 | codex  |        5 |   4 |       25 |  14 |   6 |       38.6 |   13.6 |    29.1% | $0.37 |    $0.09 |     2.3 |
|   7 | codex  |        6 |   4 |       29 |  16 |   8 |       42.7 |   13.7 |    29.2% | $0.35 |    $0.09 |     1.9 |
|   8 | codex  |        4 |   0 |       29 |  13 |  10 |       36.4 |    7.4 |    20.9% | $0.31 |    $0.10 |     1.4 |
|   9 | codex  |        3 |   1 |       30 |  14 |   8 |       40.9 |   10.9 |    22.7% | $0.34 |    $0.11 |     7.3 |
|  10 | codex  |        6 |   3 |       33 |  17 |   6 |       54.7 |   21.7 |    26.3% | $0.35 |    $0.11 |     2.0 |
|  11 | codex  |        5 |   2 |       35 |  19 |   6 |       62.3 |   27.3 |    27.5% | $0.33 |    $0.11 |     1.6 |
|  12 | codex  |        5 |   1 |       36 |  18 |   8 |       54.6 |   18.6 |    23.8% | $0.28 |    $0.12 |     1.2 |
|  13 | codex  |        5 |   5 |       41 |  23 |   8 |       71.5 |   30.5 |    29.0% | $0.46 |    $0.11 |     3.1 |
|  14 | codex  |        3 |   2 |       43 |  24 |   9 |       72.7 |   29.7 |    29.1% | $0.47 |    $0.12 |     2.9 |
|  15 | codex  |        5 |   0 |       43 |  20 |  12 |       58.6 |   15.6 |    22.2% | $0.40 |    $0.13 |     2.1 |
|  16 | codex  |        4 |   1 |       44 |  21 |  10 |       64.7 |   20.7 |    22.7% | $0.45 |    $0.14 |     3.0 |
|  17 | codex  |        6 |   1 |       45 |  20 |  11 |       62.1 |   17.1 |    20.1% | $0.48 |    $0.14 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |        9.5 |    0.5 |     5.0% |       – |
| all sources | Chao2     |        18 |       45 |       17.0 |   17.2 |    20.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Duration formatting of a large finite value (Number.MAX_VALUE) overflows when scaled to tenths and renders Infinity/NaN components | packages/quantity/src/kinds/measure.ts:129                                                                                        |     1 |     1 | low      |
| D2  | Currency parsing silently keeps only the first amount in a pasted expression                                                       | packages/quantity/src/kinds/measure.ts:106 (currencyKind.parse)                                                                   |     2 |     2 | medium   |
| D3  | Duration formatting rounds a decimal half-second tie down at hundredth precision                                                   | packages/quantity/src/kinds/measure.ts:130 (hms)                                                                                  |     2 |     3 | medium   |
| D4  | Uppercase English locale tags suppress ordinal suffixes                                                                            | packages/quantity/src/kinds/numeral.ts:89 (ordinalKind.format)                                                                    |     2 |     3 | low      |
| D5  | Fixed decimal and maximum-decimal options can contradict one another                                                               | packages/quantity/src/kinds/plain.ts:8 (DecimalDisplay)                                                                           |     2 |     1 | low      |
| D6  | A fraction in Euler's constant cannot read a localized scientific exponent                                                         | packages/quantity/src/kinds/proportion.ts:238 (fractionKind.parse)                                                                |     2 |     3 | medium   |
| D7  | Zoom rejects the Turkish format for a pasted percentage                                                                            | packages/quantity/src/kinds/proportion.ts:377 (zoomKind.parse)                                                                    |     2 |     3 | medium   |
| D8  | Percent parsing accepts a second percent sign on the opposite side                                                                 | packages/quantity/src/kinds/proportion.ts:50 (withoutPercentSign)                                                                 |     2 |     2 | low      |
| D9  | Significant-figure and decimal-place multiplier options can contradict one another                                                 | packages/quantity/src/kinds/proportion.ts:306 (MultiplierDisplay)                                                                 |     2 |     2 | low      |
| D10 | Diagonal fraction parsing can revisit the same whitespace quadratically                                                            | packages/quantity/src/kinds/proportion.ts:177 (parseFraction)                                                                     |     2 |     2 | medium   |
| D11 | Scientific MathML drops the minus sign in Arabic                                                                                   | packages/quantity/src/kinds/scientific.ts:86 (scientificKind.mathml)                                                              |     2 |     3 | medium   |
| D12 | Uppercase duration units change the meaning of fractional seconds                                                                  | packages/quantity/src/kinds/measure.ts:198 (secondsTyped)                                                                         |     2 |     1 | medium   |
| D13 | Bytes can show 1,000 kB at the megabyte promotion boundary                                                                         | packages/quantity/src/kinds/measure.ts:233 (byteScale)                                                                            |     3 |     2 | medium   |
| D14 | Compact notation can show an unscaled 1000 at its promotion boundary                                                               | packages/quantity/src/kinds/plain.ts:75 (compactKind.format)                                                                      |     3 |     1 | low      |
| D15 | Constant fractions multiply the whole part of a typed mixed number                                                                 | packages/quantity/src/kinds/proportion.ts:232 (fractionKind.parse)                                                                |     3 |     1 | medium   |
| D16 | Scientific parsing rejects signed powers with an implicit mantissa                                                                 | packages/quantity/src/kinds/scientific.ts:51 (asENotation)                                                                        |     3 |     1 | low      |
| D17 | Decimal speech uses the English minus word in French                                                                               | packages/quantity/src/kinds/plain.ts:24 (decimalKind.speak)                                                                       |     4 |     1 | medium   |
| D18 | A unit display can reject its own formatted text when accepts lists only alternative units                                         | packages/quantity/src/kinds/measure.ts:72 (unitKind.parse)                                                                        |     4 |     1 | medium   |
| D19 | Currency parsing can strip a short suffix before trying the complete currency marker                                               | packages/quantity/src/kinds/measure.ts:118 (parseCurrency)                                                                        |     5 |     2 | low      |
| D20 | An ordinal with the wrong suffix is accepted as valid input                                                                        | packages/quantity/src/kinds/numeral.ts:93 (ordinalKind.parse)                                                                     |     5 |     4 | low      |
| D21 | A trailing decimal point prevents scientific power notation from parsing                                                           | packages/quantity/src/kinds/scientific.ts:53 (asENotation)                                                                        |     5 |     5 | low      |
| D22 | A fraction counted in e misreads a valid decimal exponent                                                                          | packages/quantity/src/kinds/proportion.ts:243 (fractionKind.parse)                                                                |     5 |     4 | medium   |
| D23 | Fractional seconds can turn into whole seconds after a minute alias                                                                | packages/quantity/src/kinds/measure.ts:220 (secondsTyped)                                                                         |     6 |     4 | medium   |
| D24 | Byte amounts below one kilobyte ignore the requested precision                                                                     | packages/quantity/src/kinds/measure.ts:246 (byteScale)                                                                            |     6 |     1 | low      |
| D25 | Zoom puts the percent sign on the wrong side in Turkish                                                                            | packages/quantity/src/kinds/proportion.ts:365 (zoomParts)                                                                         |     6 |     1 | low      |
| D26 | A malformed pasted exponent makes scientific parsing scan the same digits repeatedly                                               | packages/quantity/src/kinds/scientific.ts:52 (asENotation)                                                                        |     6 |     4 | medium   |
| D27 | Lowercase ISO currency codes are accepted in display options but rejected in typed amounts                                         | packages/quantity/src/kinds/measure.ts:102 (parseCurrency)                                                                        |     7 |     1 | low      |
| D28 | Duration accepts days as a value unit but rejects days in typed text                                                               | packages/quantity/src/kinds/measure.ts:165 (DURATION_UNITS)                                                                       |     7 |     2 | medium   |
| D29 | Zoom switches from 2x to 200% after its own displayed value is committed                                                           | packages/quantity/src/kinds/proportion.ts:365 (zoomParts)                                                                         |     7 |     1 | low      |
| D30 | The Roman numeral parser rejects Unicode Roman numerals copied as text                                                             | packages/quantity/src/kinds/numeral.ts:40 (fromRoman)                                                                             |     7 |     1 | low      |
| D31 | A duration tagged in minutes rounds down at a half-second tie                                                                      | packages/quantity/src/kinds/measure.ts:170 (durationKind.format), packages/quantity/src/kinds/measure.ts:198 (durationKind.speak) |     9 |     1 | medium   |
| D32 | Duration speech reads floating-point subtraction residue aloud                                                                     | packages/quantity/src/kinds/measure.ts:197 (durationKind.speak)                                                                   |    10 |     1 | low      |
| D33 | Currency amounts can be formatted with separators that their parser does not recognize together                                    | packages/quantity/src/kinds/measure.ts:102 (parseCurrency)                                                                        |    10 |     1 | medium   |
| D34 | Constant fraction input silently turns subtraction into a negative coefficient                                                     | packages/quantity/src/kinds/proportion.ts:246 (fractionKind.parse)                                                                |    10 |     1 | medium   |
| D35 | Duration parsing accepts meters as minutes                                                                                         | packages/quantity/src/kinds/measure.ts:164 (DURATION_UNITS)                                                                       |    11 |     2 | medium   |
| D36 | A multiplier can drop its custom suffix before matching it                                                                         | packages/quantity/src/kinds/proportion.ts:335 (multiplierKind.parse)                                                              |    11 |     1 | low      |
| D37 | Named fraction input can join digits on either side of the constant into one number                                                | packages/quantity/src/kinds/proportion.ts:246 (fractionKind.parse)                                                                |    12 |     1 | medium   |
| D38 | A bare edit in a tagged byte field is interpreted in bytes                                                                         | packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)                                                                      |    13 |     2 | medium   |
| D39 | Converting a tagged byte count can move a half-byte below the rounding tie                                                         | packages/quantity/src/kinds/measure.ts:244 (bytesKind.format), packages/quantity/src/kinds/measure.ts:253 (bytesKind.speak)       |    13 |     1 | medium   |
| D40 | A registered unit without spoken names reads its lookup key instead of its symbol                                                  | packages/quantity/src/kinds/measure.ts:19 (speakUnit)                                                                             |    13 |     3 | low      |
| D41 | A constant whose lowercase spelling expands can read its own fraction as a different number                                        | packages/quantity/src/kinds/proportion.ts:192 (constantIn)                                                                        |    13 |     5 | low      |
| D42 | The Roman conversion helper documents a range check that happens after rounding                                                    | packages/quantity/src/kinds/numeral.ts:25 (toRoman)                                                                               |    13 |     2 | low      |
| D43 | A replacement byte symbol works as a quantity tag but fails to parse as typed input                                                | packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)                                                                      |    14 |     3 | medium   |
| D44 | Fractions counted in e reject a coefficient written in scientific notation                                                         | packages/quantity/src/kinds/proportion.ts:209 (parseConstantFraction)                                                             |    14 |     4 | low      |
| D45 | Scientific notation parsing rejects an explicit positive (plus-signed) superscript exponent                                        | packages/quantity/src/kinds/scientific.ts:62 (takeExponent)                                                                       |    16 |     2 | low      |
| D46 | Committing a percentage at an exact tone boundary can select the lower tone                                                        | packages/quantity/src/kinds/proportion.ts:38 (percentKind.parse)                                                                  |    17 |     1 | medium   |
