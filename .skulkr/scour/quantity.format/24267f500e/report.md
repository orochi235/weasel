# quantity.format: saturation

Repeated blind reviews of the area `quantity.format` (9 files, 899 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report quantity.format` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       32 |       40.3 |    8.3 |     9.9% |       – |
| all sources | Chao2     |         6 |       32 |        5.0 |    8.3 |     9.9% |       – |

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
