# quantity.format: saturation

Repeated blind reviews of the area `quantity.format` (10 files, 899 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D55 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr ledger report quantity.format` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.02 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  14 |       16 |  14 |   2 |       40.5 |   24.5 |    60.5% | $0.25 |    $0.02 |     2.9 |
|   3 | codex  |       19 |   7 |       23 |   9 |  12 |       25.3 |    2.3 |     9.9% | $0.23 |    $0.02 |     2.7 |
|   4 | codex  |       20 |   4 |       27 |   8 |   8 |       30.0 |    3.0 |     8.1% | $0.23 |    $0.03 |     2.6 |
|   5 | codex  |       23 |   5 |       32 |  10 |   5 |       40.0 |    8.0 |     9.5% | $0.29 |    $0.03 |     3.3 |
|   6 | codex  |        8 |   8 |       40 |  18 |   5 |       67.0 |   27.0 |    17.6% | $0.39 |    $0.03 |     2.4 |
|   7 | codex  |        7 |   3 |       43 |  17 |   9 |       56.8 |   13.8 |    14.6% | $0.32 |    $0.04 |     1.7 |
|   8 | codex  |        7 |   4 |       47 |  20 |   8 |       68.9 |   21.9 |    16.9% | $0.37 |    $0.04 |     2.0 |
|   9 | codex  |        5 |   4 |       51 |  24 |   7 |       87.6 |   36.6 |    20.2% | $0.34 |    $0.05 |     1.6 |
|  10 | codex  |        7 |   0 |       51 |  20 |  10 |       69.0 |   18.0 |    15.3% | $0.34 |    $0.05 |     2.1 |
|  11 | codex  |        5 |   1 |       52 |  18 |  13 |       63.3 |   11.3 |    12.8% | $0.32 |    $0.06 |     1.5 |
|  12 | codex  |        9 |   2 |       54 |  19 |  11 |       69.0 |   15.0 |    13.0% | $0.38 |    $0.06 |     2.2 |
|  13 | codex  |        6 |   6 |       60 |  25 |  11 |       86.2 |   26.2 |    16.9% | $0.52 |    $0.07 |     3.7 |
|  14 | codex  |        4 |   1 |       61 |  23 |  14 |       78.5 |   17.5 |    14.8% | $0.42 |    $0.07 |     2.6 |
|  15 | codex  |        5 |   2 |       63 |  24 |  13 |       83.7 |   20.7 |    15.2% | $0.45 |    $0.08 |     3.5 |
|  16 | codex  |        4 |   2 |       65 |  26 |  13 |       89.4 |   24.4 |    16.1% | $0.44 |    $0.08 |     3.0 |
|  17 | codex  |        5 |   1 |       66 |  25 |  15 |       85.6 |   19.6 |    14.9% | $0.50 |    $0.09 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.6 |    3.6 |    18.8% |       – |
| all sources | Chao2     |        18 |       66 |       17.0 |   19.7 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Parsing a displayed instant can shift it by several hours.                                                               | packages/quantity/src/kinds/time.ts:77                            |     1 |     5 | medium   |
| D2  | Formatting a finite timestamp outside the supported range throws a RangeError instead of producing the fallback display. | packages/quantity/src/kinds/time.ts:71                            |     1 |     5 | medium   |
| D3  | Localized instant text with numeric dates can fail to parse in the same locale.                                          | packages/quantity/src/kinds/time.ts:77 (instantKind.parse)        |     2 |     3 | medium   |
| D4  | ISO instant output loses the era.                                                                                        | packages/quantity/src/kinds/time.ts:55 (isoParts)                 |     2 |     3 | low      |
| D5  | ISO instant output omits required year padding.                                                                          | packages/quantity/src/kinds/time.ts:55 (isoParts)                 |     2 |     4 | low      |
| D6  | Relative countdowns can wake after the displayed direction changes.                                                      | packages/quantity/src/kinds/time.ts:167 (relativeKind.nextChange) |     2 |     4 | medium   |
| D7  | The generic change search skips temporary changes in displayed text.                                                     | packages/quantity/src/nextChange.ts:24 (searchedChange)           |     2 |     4 | medium   |
| D8  | Short exact-case unit suffixes hide longer case-insensitive matches.                                                     | packages/quantity/src/number.ts:306 (unitEndingAt)                |     2 |     4 | medium   |
| D9  | Compound amounts fail to parse when an accepted unit spelling contains digits.                                           | packages/quantity/src/number.ts:287 (compoundValue)               |     2 |     4 | medium   |
| D10 | Localized grouped numbers with supplementary-plane digits fail to parse.                                                 | packages/quantity/src/number.ts:146 (readShape)                   |     2 |     2 | low      |
| D11 | A missing custom display kind can make decimal fallback throw.                                                           | packages/quantity/src/present.ts:97 (partsOf)                     |     2 |     3 | medium   |
| D12 | A replacement decimal kind's wake callback is skipped for bare values.                                                   | packages/quantity/src/nextChange.ts:49 (nextChangeFor)            |     2 |     4 | medium   |
| D13 | Relative countdowns wake late at fractional unit thresholds.                                                             | packages/quantity/src/kinds/time.ts:132 (counted)                 |     2 |     4 | medium   |
| D14 | A later relative threshold can erase the boundary imposed by an earlier threshold.                                       | packages/quantity/src/kinds/time.ts:132 (counted)                 |     2 |     4 | medium   |
| D15 | The localized parser's API documentation promises input forms the parser deliberately rejects.                           | packages/quantity/src/localized.ts:37 (parseNumber)               |     2 |     4 | low      |
| D16 | Retagging a literal quantity preserves its old value in the return type.                                                 | packages/quantity/src/quantity.ts:57 (retag)                      |     2 |     3 | medium   |
| D17 | The text change search can hang at zero.                                                                                 | packages/quantity/src/nextChange.ts:29 (searchedChange)           |     3 |     2 | high     |
| D18 | The English separator fallback discards normalization of local digits.                                                   | packages/quantity/src/number.ts:86 (parseNumberIn)                |     3 |     2 | medium   |
| D19 | Formatting millisecond-tagged instants can lose one millisecond.                                                         | packages/quantity/src/kinds/time.ts:50 (epochMs)                  |     3 |     2 | low      |
| D20 | The run-count override can produce an infinite test timeout.                                                             | packages/quantity/src/pbt.fixture.ts:9 (runs)                     |     3 |     1 | low      |
| D21 | Currency parsing treats a trailing exponent sign as the amount's sign.                                                   | packages/quantity/src/number.ts:209 (numberWithin)                |     3 |     3 | medium   |
| D22 | Relative change scheduling compares two different strings for the same displayed “now” state.                            | packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange) |     3 |     3 | low      |
| D23 | The bisection midpoint can overflow even when the change interval is finite.                                             | packages/quantity/src/nextChange.ts:30 (searchedChange)           |     3 |     1 | low      |
| D24 | Currency parsing silently drops a magnitude suffix separated by a space.                                                 | packages/quantity/src/number.ts:206 (numberWithin)                |     4 |     1 | medium   |
| D25 | An unknown tag bypasses the registered decimal display override.                                                         | packages/quantity/src/present.ts:45 (displayKindOf)               |     4 |     1 | low      |
| D26 | Compact formatting grows without a width bound above trillions.                                                          | packages/quantity/src/number.ts:67 (formatCompactIn)              |     4 |     1 | low      |
| D27 | Compound parsing rejects a trailing decimal mark that single-unit parsing accepts.                                       | packages/quantity/src/number.ts:274 (termNumberEndingAt)          |     4 |     2 | low      |
| D28 | A negative cache capacity causes the eviction loop to hang.                                                              | packages/quantity/src/memo.ts:15 (remembered)                     |     5 |     1 | low      |
| D29 | The parser does not accept canonical unit names as spellings.                                                            | packages/quantity/src/number.ts:226 (withSpellings)               |     5 |     1 | low      |
| D30 | Reciprocal scaling loses representable results when the unit factor is very small.                                       | packages/quantity/src/number.ts:237 (scaled)                      |     5 |     1 | low      |
| D31 | The README's hex display cannot parse its own formatted output.                                                          | packages/quantity/src/present.ts:143 (parseAs)                    |     5 |     1 | low      |
| D32 | Compact formatting drops locale sign marks when it adds a magnitude suffix.                                              | packages/quantity/src/number.ts:72 (formatCompactIn)              |     5 |     1 | low      |
| D33 | Instant formats using a non-Gregorian calendar cannot read their own text                                                | packages/quantity/src/kinds/time.ts:75 (instantKind)              |     6 |     5 | medium   |
| D34 | Instant parsing loses the displayed UTC offset during a fall-back transition                                             | packages/quantity/src/kinds/time.ts:83 (instantKind.parse)        |     6 |     5 | medium   |
| D35 | Explicit date numbering systems format digits the instant reader cannot parse                                            | packages/quantity/src/kinds/time.ts:79 (instantKind.format)       |     6 |     4 | medium   |
| D36 | Swiss grouping can swallow the foot marker in an adjacent compound measurement                                           | packages/quantity/src/number.ts:172 (delocalized)                 |     6 |     1 | low      |
| D37 | Decimal exponents work in a single measurement and fail in a compound measurement                                        | packages/quantity/src/number.ts:248 (termNumberEndingAt)          |     6 |     1 | low      |
| D38 | Ungrouped localized numbers do not read back through parseSignedNumber                                                   | packages/quantity/src/number.ts:44 (parseSignedNumber)            |     6 |     1 | low      |
| D39 | Scientific number formatting retains an ASCII minus in the exponent                                                      | packages/quantity/src/number.ts:26 (numberTextIn)                 |     6 |     3 | low      |
| D40 | Retagging a class instance returns a plain object typed as the class                                                     | packages/quantity/src/quantity.ts:57 (retag)                      |     6 |     4 | medium   |
| D41 | ISO instant parsing accepts a nonexistent local time during a spring-forward gap                                         | packages/quantity/src/kinds/time.ts:85 (instantKind.parse)        |     7 |     3 | medium   |
| D42 | Instant parsing treats invalid ISO offset minutes as a valid offset                                                      | packages/quantity/src/kinds/time.ts:85 (instantKind.parse)        |     7 |     2 | medium   |
| D43 | A missing display kind can still force its stacked rendering option                                                      | packages/quantity/src/present.ts:138 (present)                    |     7 |     2 | low      |
| D44 | A digit in a unit name blocks parsing the next term's French thousands group                                             | packages/quantity/src/number.ts:172 (delocalized)                 |     8 |     2 | low      |
| D45 | Replacing an infinity label preserves the old label's literal type                                                       | packages/quantity/src/quantity.ts:27 (withInfinity)               |     8 |     2 | low      |
| D46 | Adjacent compound terms fail to parse when the first unit ends in a digit                                                | packages/quantity/src/number.ts:226 (compoundTermsOf)             |     8 |     3 | low      |
| D47 | Formatting with the browser default can re-enter locale detection through a custom display kind                          | packages/quantity/src/localized.ts:9 (defaultLocale)              |     8 |     1 | medium   |
| D48 | Instant display options allow combinations that throw during formatting                                                  | packages/quantity/src/kinds/time.ts:39 (InstantDisplay)           |     9 |     2 | medium   |
| D49 | Out-of-range finite instants produce text their display cannot read                                                      | packages/quantity/src/kinds/time.ts:80 (instantKind.format)       |     9 |     1 | low      |
| D50 | Group separators in an exponent are silently removed when parsing                                                        | packages/quantity/src/number.ts:172 (delocalized)                 |     9 |     2 | low      |
| D51 | Affine unit parsing disagrees with the unit conversion API at ordinary temperatures                                      | packages/quantity/src/number.ts:111 (readNumber)                  |     9 |     1 | low      |
| D52 | Relative countdowns can leave an old count displayed long after its boundary                                             | packages/quantity/src/kinds/time.ts:187 (relativeKind.nextChange) |    11 |     1 | low      |
| D53 | The live instant readout can sleep through changes in a repeating day period                                             | packages/quantity/src/kinds/time.ts:77 (instantKind)              |    12 |     1 | medium   |
| D54 | Summing typed decimal terms of a compound amount introduces floating-point noise into ordinary amounts                   | packages/quantity/src/number.ts:275 (compoundValue)               |    12 |     1 | low      |
| D55 | Compound quantities reject magnitude suffixes that are accepted on a single quantity                                     | packages/quantity/src/number.ts:251 (compoundTermsOf)             |    13 |     5 | medium   |
| D56 | Native digits in custom unit names are changed before suffix lookup, so the unit is not matched                          | packages/quantity/src/number.ts:91 (parseNumberIn)                |    13 |     2 | low      |
| D57 | Retagging drops prototype accessors that supply a tagged quantity's unit or display                                      | packages/quantity/src/quantity.ts:68 (retag)                      |    13 |     5 | medium   |
| D58 | Relative displays can truncate an exact whole-second offset one second early                                             | packages/quantity/src/kinds/time.ts:246 (relativeParts)           |    13 |     1 | low      |
| D59 | An instant's wake time can round back onto the old text when an origin is set                                            | packages/quantity/src/kinds/time.ts:174 (instantKind.nextChange)  |    13 |     2 | medium   |
| D60 | Reading an ISO instant in minutes can commit the preceding second                                                        | packages/quantity/src/kinds/time.ts:182 (instantKind.parse)       |    13 |     2 | medium   |
| D61 | A localized midnight can be parsed as the end of its date                                                                | packages/quantity/src/kinds/time.ts:179 (instantKind.parse)       |    14 |     1 | medium   |
| D62 | Replacing the infinity word on a union display type can retain the old, false literal infinity word                      | packages/quantity/src/quantity.ts:36 (WithInfinity)               |    15 |     2 | low      |
| D63 | Zoom readouts switch to English when a localized percentage becomes a multiplier                                         | packages/quantity/src/kinds/zoom.ts:51 (zoomKind.speak)           |    15 |     1 | medium   |
| D64 | Adding an infinity word to a display can produce a result type through which the added word is not accessible            | packages/quantity/src/quantity.ts:36 (WithInfinity)               |    16 |     1 | low      |
| D65 | The ISO instant display options type accepts localized formatting fields that have no effect on ISO output               | packages/quantity/src/kinds/time.ts:58 (InstantDisplay)           |    16 |     1 | low      |
| D66 | Relative displays silently ignore a year threshold                                                                       | packages/quantity/src/kinds/time.ts:214 (RelativeDisplay)         |    17 |     1 | low      |
