# quantity.catalog: saturation

Repeated blind reviews of the area `quantity.catalog` (12 files, 912 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report quantity.catalog` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.26 |    $0.02 |     2.2 |
|   3 | codex  |       16 |   7 |       21 |  12 |   8 |       27.0 |    6.0 |    23.2% | $0.24 |    $0.02 |     2.6 |
|   4 | codex  |       14 |   1 |       22 |   8 |   6 |       26.0 |    4.0 |    11.9% | $0.21 |    $0.03 |     1.9 |
|   5 | codex  |       11 |   0 |       22 |   5 |   8 |       23.3 |    1.3 |     5.0% | $0.18 |    $0.04 |     1.7 |
|   6 | codex  |       11 |  11 |       33 |  16 |   8 |       46.3 |   13.3 |    19.9% | $0.32 |    $0.04 |     1.6 |
|   7 | codex  |       10 |   4 |       37 |  14 |  14 |       43.0 |    6.0 |    13.6% | $0.45 |    $0.05 |     2.6 |
|   8 | codex  |       12 |   4 |       41 |  15 |  12 |       49.2 |    8.2 |    13.7% | $0.34 |    $0.05 |     1.7 |
|   9 | codex  |       11 |   3 |       44 |  17 |  11 |       55.7 |   11.7 |    14.6% | $0.33 |    $0.05 |     1.5 |
|  10 | codex  |        9 |   2 |       46 |  19 |  11 |       60.8 |   14.8 |    15.4% | $0.31 |    $0.06 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       50.1 |   26.1 |    23.9% |       – |
| all sources | Chao2     |        11 |       46 |       10.0 |   14.9 |    15.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                             | where                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Resizing a banded range can produce infinite interior seams from finite endpoints, leaving the bands out of order. | packages/quantity/src/bands.ts:164                                 |     1 |     4 | low      |
| D2  | A short lock array prevents the range from resizing                                                                | packages/quantity/src/bands.ts:121 (edgeReach)                     |     2 |     4 | medium   |
| D3  | Mutating an alias array after registration makes the catalog disagree with itself                                  | packages/quantity/src/catalog.ts:51 (formOf)                       |     2 |     4 | low      |
| D4  | Custom units can appear in the order their aliases first appeared                                                  | packages/quantity/src/catalog.ts:155 (catalogUnits)                |     2 |     4 | low      |
| D5  | CSS length units in the catalog can produce unitless preference values                                             | packages/quantity/src/catalog.ts:66 (BUILTIN)                      |     2 |     1 | medium   |
| D6  | Arabic scientific ranges treat a negative exponent as a negative endpoint                                          | packages/quantity/src/composite.ts:47 (showsNegative)              |     2 |     3 | low      |
| D7  | Literal suffixes can be removed along with a shared range unit                                                     | packages/quantity/src/composite.ts:29 (measureTail)                |     2 |     1 | low      |
| D8  | Small slider steps can erase the infinity stop                                                                     | packages/quantity/src/endless.ts:48 (beside)                       |     2 |     4 | low      |
| D9  | A temporary display registration can persistently change the default number locale                                 | packages/quantity/src/fieldLocale.ts:24 (fieldLocale)              |     2 |     4 | medium   |
| D10 | An infinity label with surrounding whitespace fails to read back                                                   | packages/quantity/src/infinity.ts:39 (readInfinity)                |     2 |     4 | low      |
| D11 | Localized negative infinity copied from Intl is rejected                                                           | packages/quantity/src/infinity.ts:35 (readInfinity)                |     2 |     2 | low      |
| D12 | Locale-insensitive fallback can reverse a custom infinity label's sign                                             | packages/quantity/src/infinity.ts:39 (readInfinity)                |     2 |     2 | low      |
| D13 | An unchanged seam update returns a new array                                                                       | packages/quantity/src/bands.ts:52 (withSeams)                      |     2 |     4 | low      |
| D14 | Number parts can retain an ASCII minus sign after a currency prefix                                                | packages/quantity/src/kind.ts:58 (numberPart)                      |     2 |     2 | low      |
| D15 | Rescaling can give a collapsed final band a negative length.                                                       | packages/quantity/src/bands.ts:171 (scaleEdges)                    |     3 |     2 | medium   |
| D16 | Range formatting drops one of two different measures that share a glyph.                                           | packages/quantity/src/composite.ts:42 (rangeEnds)                  |     3 |     2 | medium   |
| D17 | A decimal halfway point can snap away from the infinity stop.                                                      | packages/quantity/src/endless.ts:40 (endlessTrack)                 |     3 |     2 | low      |
| D18 | Rescaling can discard a changed edge when the total span rounds to its previous value.                             | packages/quantity/src/bands.ts:152 (scaleEdges)                    |     3 |     2 | low      |
| D19 | A spoken infinity alias can take precedence over the displayed word for the opposite sign.                         | packages/quantity/src/infinity.ts:41 (readInfinity)                |     3 |     1 | low      |
| D20 | Plural selection rounds away digits that the unit readout displays.                                                | packages/quantity/src/kind.ts:69 (plural)                          |     3 |     1 | low      |
| D21 | Scientific notation loses number-part styling after the mantissa.                                                  | packages/quantity/src/kind.ts:82 (intlParts)                       |     3 |     1 | low      |
| D22 | Normalizing an already normalized partition returns a new array.                                                   | packages/quantity/src/bands.ts:23 (normalizeBands)                 |     4 |     2 | low      |
| D23 | bands.ts is an empty leftover module                                                                               | packages/ui/src/components/BandEditor/bands.ts:1                   |     – |     0 | low      |
| D24 | Released unit names accumulate in the catalog                                                                      | packages/quantity/src/catalog.ts:135 (registerUnit)                |     6 |     5 | low      |
| D25 | Edge reach permits moves beyond the requested limit                                                                | packages/quantity/src/bands.ts:112 (edgeReach)                     |     6 |     1 | low      |
| D26 | Scientific exponents retain an ASCII minus in formatted parts                                                      | packages/quantity/src/kind.ts:88 (intlParts)                       |     6 |     1 | low      |
| D27 | A nonexistent spring-forward time silently becomes an earlier time                                                 | packages/quantity/src/kinds/instantZone.ts:55 (msInZone)           |     6 |     5 | medium   |
| D28 | ISO offset components accept out-of-range hours and minutes                                                        | packages/quantity/src/kinds/instantParse.ts:23 (isoMs)             |     6 |     5 | medium   |
| D29 | Flexible day periods reject text the same display writes                                                           | packages/quantity/src/kinds/instantLocalized.ts:110 (wordsOf)      |     6 |     5 | medium   |
| D30 | Narrow month names silently commit a different month                                                               | packages/quantity/src/kinds/instantLocalized.ts:110 (wordsOf)      |     6 |     4 | low      |
| D31 | A shown time-zone abbreviation cannot disambiguate the repeated fall-back hour                                     | packages/quantity/src/kinds/instantLocalized.ts:28 (localizedWall) |     6 |     5 | medium   |
| D32 | Typed 24-hour times wrap to midnight on the same date                                                              | packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)      |     6 |     1 | low      |
| D33 | Two CSS absolute length units have no catalog metadata                                                             | packages/quantity/src/catalog.ts:67 (BUILTIN)                      |     6 |     1 | low      |
| D34 | An origin on the 31st prevents a month-and-year display from reading shorter months                                | packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)      |     6 |     2 | medium   |
| D35 | Raising the minimum past an existing seam creates a reversed band                                                  | packages/quantity/src/bands.ts:24 (normalizeBands)                 |     7 |     2 | medium   |
| D36 | Range suffix elision can hide that the ends use different units                                                    | packages/quantity/src/composite.ts:40 (sameMeasure)                |     7 |     1 | low      |
| D37 | Thai instant displays cannot parse their own dates                                                                 | packages/quantity/src/kinds/instantLocalized.ts:76 (shapeOf)       |     7 |     4 | medium   |
| D38 | Changing the viewer's time zone leaves cached instant conversions in the old zone                                  | packages/quantity/src/kinds/instantZone.ts:34 (zoneFormat)         |     7 |     2 | low      |
| D39 | A catalog collision makes a unit format with another unit's symbol                                                 | packages/quantity/src/catalog.ts:181 (unitSymbol)                  |     8 |     1 | medium   |
| D40 | Equivalent unit spellings prevent a range from sharing its suffix                                                  | packages/quantity/src/composite.ts:40 (sameMeasure)                |     8 |     1 | low      |
| D41 | An explicit numbering system can make the parser reject the digits it displays                                     | packages/quantity/src/kinds/instantLocalized.ts:35 (localizedWall) |     8 |     1 | low      |
| D42 | A weekday that contradicts the date is silently ignored                                                            | packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)      |     8 |     1 | low      |
| D43 | Twelve-hour parsing normalizes invalid hours into valid times instead of rejecting them                            | packages/quantity/src/kinds/instantLocalized.ts:55 (wallFrom)      |     9 |     1 | medium   |
| D44 | Moving seams can reverse a band or put it outside the partition                                                    | packages/quantity/src/bands.ts:53 (withSeams)                      |     9 |     1 | medium   |
| D45 | A weekday-only display parses every weekday as the origin's date                                                   | packages/quantity/src/kinds/instantLocalized.ts:58 (wallFrom)      |     9 |     1 | low      |
| D46 | A short seam list creates bands with undefined starts                                                              | packages/quantity/src/bands.ts:53 (withSeams)                      |    10 |     1 | low      |
| D47 | Locale probes accept a parser that consistently returns the wrong number                                           | packages/quantity/src/fieldLocale.ts:50 (roundTrips)               |    10 |     1 | low      |
