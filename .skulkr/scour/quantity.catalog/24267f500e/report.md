# quantity.catalog: saturation

Repeated blind reviews of the area `quantity.catalog` (16 files, 912 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D48 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr ledger report quantity.catalog` rewrites this file from the ledger.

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
|  10 | codex  |        9 |   2 |       45 |  18 |  11 |       58.3 |   13.3 |    14.7% | $0.31 |    $0.06 |     1.3 |
|  11 | codex  |       11 |  10 |       55 |  28 |  11 |       87.4 |   32.4 |    22.0% | $0.57 |    $0.06 |     4.2 |
|  12 | codex  |        9 |   4 |       59 |  27 |  16 |       79.9 |   20.9 |    19.2% | $0.56 |    $0.06 |     4.2 |
|  13 | codex  |        6 |   2 |       61 |  28 |  14 |       86.8 |   25.8 |    19.4% | $0.53 |    $0.07 |     3.8 |
|  14 | codex  |       11 |   4 |       65 |  28 |  16 |       87.8 |   22.8 |    17.9% | $0.63 |    $0.08 |     5.3 |
|  15 | codex  |        6 |   0 |       65 |  26 |  17 |       83.6 |   18.6 |    15.9% | $0.57 |    $0.08 |     4.6 |
|  16 | codex  |        8 |   2 |       67 |  27 |  16 |       88.4 |   21.4 |    15.8% | $0.52 |    $0.09 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       28.8 |    6.8 |    14.7% |       – |
| all sources | Chao2     |        17 |       67 |       16.0 |   21.4 |    15.9% |       – |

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
| D47 | Locale probes accept a parser that consistently returns the wrong number                                           | packages/quantity/src/fieldLocale.ts:50 (roundTrips)               |    10 |     2 | medium   |
| D48 | Re-registering a unit during its release retains its old list position                                             | packages/quantity/src/catalog.ts:145 (registerUnit)                |    11 |     5 | low      |
| D49 | A positive infinity label containing a hyphen triggers negative range spacing                                      | packages/quantity/src/composite.ts:63 (showsNegative)              |    11 |     3 | low      |
| D50 | Duration aliases can change the meaning of built-in hour text                                                      | packages/quantity/src/kinds/duration.ts:149 (termAt)               |    11 |     4 | medium   |
| D51 | Arabic ranges repeat the percent sign because of a trailing direction mark                                         | packages/quantity/src/composite.ts:33 (measureTail)                |    11 |     2 | low      |
| D52 | A zone-only readout can sleep through its next daylight-saving transition                                          | packages/quantity/src/kinds/instantChange.ts:21 (wallStepOf)       |    11 |     4 | medium   |
| D53 | An overlong localized calendar year throws during parsing                                                          | packages/quantity/src/kinds/instantCalendar.ts:127 (dayIn)         |    11 |     4 | medium   |
| D54 | Non-Gregorian narrow month names silently select the first of several dates                                        | packages/quantity/src/kinds/instantCalendar.ts:200 (daysFor)       |    11 |     4 | medium   |
| D55 | Uppercased Turkish month names fail case-insensitive date entry                                                    | packages/quantity/src/kinds/instantShape.ts:70 (shapeOf)           |    11 |     3 | low      |
| D56 | Year-only calendar edits shift months after a leap month                                                           | packages/quantity/src/kinds/instantCalendar.ts:202 (daysFor)       |    11 |     4 | medium   |
| D57 | ISO end-of-day timestamps are rejected                                                                             | packages/quantity/src/kinds/instantParse.ts:35 (isoMs)             |    11 |     2 | low      |
| D58 | A duration input in milliseconds can return a fraction for an exact millisecond                                    | packages/quantity/src/kinds/duration.ts:112 (durationKind.parse)   |    12 |     1 | medium   |
| D59 | Reusing a duration abbreviation can change what the screen reader says it measures                                 | packages/quantity/src/kinds/duration.ts:106 (durationKind.speak)   |    12 |     2 | medium   |
| D60 | A percent range repeats its shared suffix when one endpoint has unit metadata                                      | packages/quantity/src/composite.ts:49 (sameMeasure)                |    12 |     1 | low      |
| D61 | The last catalog listing retains removed registrations                                                             | packages/quantity/src/catalog.ts:161 (catalogUnits)                |    12 |     2 | low      |
| D62 | Nested locale probes can re-enter an earlier probe                                                                 | packages/quantity/src/fieldLocale.ts:33 (fieldLocale)              |    13 |     1 | medium   |
| D63 | The instant scan skips a date change when a clock falls back across midnight                                       | packages/quantity/src/kinds/instantChange.ts:52 (instantChangeMs)  |    13 |     1 | medium   |
| D64 | A narrow weekday with two meanings silently picks one when the day of month is present                             | packages/quantity/src/kinds/instantLocalized.ts:56 (shownDates)    |    14 |     1 | low      |
| D65 | A Gregorian date without an era reads as AD even when the origin is BC                                             | packages/quantity/src/kinds/instantLocalized.ts:62 (yearOf)        |    14 |     2 | low      |
| D66 | A registered time alias works in typed text but is ignored as a duration tag                                       | packages/quantity/src/kinds/duration.ts:46 (clockOf)               |    14 |     1 | medium   |
| D67 | A mistyped Gregorian year throws when the display includes the zone name                                           | packages/quantity/src/kinds/instantLocalized.ts:115 (monthNamed)   |    14 |     1 | medium   |
| D68 | A shadowed symbol can make the catalog omit the spelling it writes                                                 | packages/quantity/src/catalog.ts:205 (unitSpellings)               |    16 |     1 | low      |
| D69 | Duration can read an exact catalog alias as a different unit                                                       | packages/quantity/src/kinds/duration.ts:149 (termAt)               |    16 |     1 | low      |
