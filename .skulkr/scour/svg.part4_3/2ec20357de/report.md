# svg.part4_3: saturation

Repeated blind reviews of the area `svg.part4_3` (10 files, 948 lines) at the frozen commit
`2ec20357de`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.4%). The next defect should cost about $0.15. `skulkr scour report svg.part4_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       17 |  17 |       17 |  17 |   0 |          – |      – |        – | $0.69 |    $0.04 |     3.4 |
|   2 | codex  |       17 |   5 |       22 |  10 |  12 |       24.1 |    2.1 |     8.7% | $0.70 |    $0.06 |     4.5 |
|   3 | codex  |       19 |   5 |       27 |  11 |   6 |       33.7 |    6.7 |    13.4% | $0.76 |    $0.08 |     5.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       29 |       44.0 |   15.0 |    19.4% |       – |
| all sources | Chao2     |         9 |       29 |        3.0 |   15.0 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                  | where                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | Outlining text removes its exported ID and animation decoration.                                        | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)       |     1 |     3 | medium   |
| D2  | A restarted text line with inherited x is read as a baseline shift.                                     | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine) |     – |     0 | medium   |
| D3  | Trailing hard line breaks disappear when text is reopened.                                              | packages/svg/src/tspanLines.ts:189 (joinLines)              |     – |     0 | medium   |
| D4  | Explicit blank lines vanish when serialized pitch rounds to zero.                                       | packages/svg/src/tspanLines.ts:124 (startsLine)             |     1 |     2 | low      |
| D5  | Embedded fallback fonts are declared under font-family names the text cannot match                      | packages/svg/src/textModes.ts:121 (fontFacesXml)            |     1 |     3 | medium   |
| D6  | Outlining rotated text rotates its document-space gradient                                              | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)       |     1 |     1 | medium   |
| D7  | Embedding a substituted face suppresses synthetic bold and italic                                       | packages/svg/src/textModes.ts:80 (withTextMode)             |     1 |     3 | medium   |
| D8  | Automatic live-text bounds can crop glyph ink that extends outside its line box                         | packages/svg/src/textBounds.ts:20 (textInkBox)              |     1 |     2 | medium   |
| D9  | Shrinking a text transform also shrinks the viewBox allowance for a pixel-unit stroke                   | packages/svg/src/textBounds.ts:28 (textInkBox)              |     1 |     3 | medium   |
| D10 | Automatic text bounds throw for long lists of styled runs                                               | packages/svg/src/textBounds.ts:28 (textInkBox)              |     1 |     3 | low      |
| D11 | Unmeasured export leaves carriage-return and Unicode hard breaks inside one SVG text chunk              | packages/svg/src/tspanLines.ts:60 (linesXml)                |     1 |     3 | medium   |
| D12 | Export can emit a blank-line count that its own importer discards                                       | packages/svg/src/tspanLines.ts:54 (linesXml)                |     1 |     3 | low      |
| D13 | Nested positioning lists misindex glyphs across a whitespace-mode override                              | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)      |     1 |     3 | medium   |
| D14 | Finite transform arguments can yield a nonfinite matrix with no warning                                 | packages/svg/src/transform.ts:113 (parseTransform)          |     1 |     2 | low      |
| D15 | Empty positioned spans move the imported text pen                                                       | packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine) |     1 |     3 | medium   |
| D16 | A horizontal reposition after a raised span is read as a spurious line break                            | packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine) |     1 |     1 | medium   |
| D17 | Averaging uneven line pitch counts a multi-line step as one sample                                      | packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight) |     1 |     3 | low      |
| D18 | Trimmed pixel-unit dashes take their phase from the unscaled path length                                | packages/svg/src/trimmedStroke.ts:58 (strokeRuns)           |     1 |     2 | medium   |
| D19 | Round-trip normalization flags sub-micro-unit differences as regressions                                | packages/svg/src/testing/roundTrip.ts:70 (round)            |     1 |     1 | low      |
| D20 | Round-trip normalization hides changes to whether an open path is filled                                | packages/svg/src/testing/roundTrip.ts:87 (normalizeOutline) |     2 |     1 | low      |
| D21 | Serializing a matrix rounds small scale factors to zero                                                 | packages/svg/src/transform.ts:180 (formatMatrix)            |     2 |     1 | low      |
| D22 | Scaling close to 1 can be silently dropped when a matrix is read as a pure rotation                     | packages/svg/src/transform.ts:159 (decomposeRotation)       |     2 |     2 | low      |
| D23 | A single SVG text direction loses per-paragraph auto alignment                                          | packages/svg/src/textAnchor.ts:7 (svgDirection)             |     2 |     2 | medium   |
| D24 | The default viewBox follows the text box and crops unwrapped lines that run past it                     | packages/svg/src/textBounds.ts:19 (textInkBox)              |     2 |     1 | medium   |
| D25 | Shrink-to-fit text keeps its original inherited stroke width instead of scaling it with the fitted text | packages/svg/src/textModes.ts:111 (settled)                 |     3 |     1 | medium   |
| D26 | Marked outlined strokes restart a global trim in each subpath instead of trimming across the whole path | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)        |     3 |     1 | medium   |
| D27 | Outlined trimmed strokes reopen on import with the entire stroke visible, losing the trim               | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)        |     3 |     1 | medium   |
| D28 | Stroke reach ignores square dash caps, so they can extend past the automatic text viewBox               | packages/svg/src/textBounds.ts:38 (strokeReach)             |     3 |     1 | low      |
| D29 | SVG import accepts and applies transform functions whose names are wrongly capitalized                  | packages/svg/src/transform.ts:102 (parseTransform)          |     3 |     1 | low      |
