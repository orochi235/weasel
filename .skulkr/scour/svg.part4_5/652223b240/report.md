# svg.part4_5: saturation

Repeated blind reviews of the area `svg.part4_5` (7 files, 1094 lines) at the frozen commit
`652223b240`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report svg.part4_5` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.47 |    $0.07 |     1.8 |
|   2 | codex  |        5 |   3 |       10 |   8 |   2 |       18.0 |    8.0 |    44.4% | $0.53 |    $0.10 |     2.2 |
|   3 | codex  |        9 |   2 |       12 |   6 |   4 |       15.0 |    3.0 |    18.0% | $0.53 |    $0.13 |     2.1 |
|   4 | codex  |        6 |   1 |       13 |   6 |   3 |       17.5 |    4.5 |    17.3% | $0.58 |    $0.16 |     2.4 |
|   5 | codex  |        8 |   2 |       15 |   7 |   3 |       21.5 |    6.5 |    17.0% | $0.50 |    $0.17 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        11 |       28 |       48.5 |   20.5 |    24.2% |       – |
| all sources | Chao2     |        11 |       28 |        5.0 |   20.5 |    24.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215 |     – |     0 | medium   |
| D2  | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)          |     – |     0 | medium   |
| D3  | Live SVG warming misses the font face used to place text on its first baseline.                                                      | packages/svg/src/warm.ts:31 (svgNeeds)                       |     – |     0 | medium   |
| D4  | Declared namespace metadata loses mixed text content and the ordering of sibling elements.                                           | packages/svg/src/types.ts:21 (NamespaceMeta)                 |     – |     0 | medium   |
| D5  | Looking up an animation's base value brings back presentation attributes that had been reverted.                                     | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)   |     – |     0 | medium   |
| D6  | When an SVG is dropped, fitting and centering ignore any content that lies outside a mark's pose.                                    | packages/svg/src/unpackFiles.ts:93 (unpackSvgFiles)          |     – |     0 | medium   |
| D7  | Animations lose the underlying color of paints set to currentColor.                                                                  | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)   |     – |     0 | medium   |
| D8  | Animations lose font-relative stroke widths as their base value.                                                                     | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)   |     – |     0 | medium   |
| D9  | A symbol's own opacity is dropped when the symbol is instanced through use.                                                          | packages/svg/src/use.ts:75 (parseUse)                        |     – |     0 | medium   |
| D10 | Reused geometry resolves percentages against the definition's viewport instead of the one where it is used.                          | packages/svg/src/use.ts:72 (parseUse)                        |     – |     0 | medium   |
| D11 | Once the use budget is used up, each rejected target's descendants are still walked.                                                 | packages/svg/src/use.ts:61 (parseUse)                        |     – |     0 | medium   |
| D12 | Failed outline loads are not reported to the warming diagnostic sink.                                                                | packages/svg/src/warm.ts:79 (warmSvg)                        |     – |     0 | medium   |
| D13 | Page backgrounds inside page groups are imported as editable scene marks instead of being treated as the page background             | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)         |     – |     0 | medium   |
| D14 | A symbol's own fill is replaced by the enclosing group's fill when the symbol is instanced through use                               | packages/svg/src/use.ts:75 (parseUse)                        |     – |     0 | medium   |
| D15 | A symbol's own transform is discarded when the symbol is referenced through use                                                      | packages/svg/src/use.ts:74 (parseUse)                        |     – |     0 | medium   |
| D16 | A scaled use loses the scaled width of strokes it inherits from an enclosing group                                                   | packages/svg/src/use.ts:53 (parseUse)                        |     – |     0 | medium   |
| D17 | Warm-up can reject on a paint that the serializer removes from the output                                                            | packages/svg/src/warm.ts:24 (svgNeeds)                       |     – |     0 | medium   |
| D18 | An empty import can silently use up a slot in the drop cascade                                                                       | packages/svg/src/unpackFiles.ts:112 (unpackSvgFiles)         |     – |     0 | low      |
| D19 | SVG file ingestion ignores the character encoding named in the XML declaration, so a file in a non-UTF-8 encoding is decoded wrongly | packages/svg/src/unpackFiles.ts:23 (readFileText)            |     – |     0 | low      |
| D20 | Import registers markers permanently even when the drafts that use them are dropped.                                                 | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)         |     – |     0 | medium   |
| D21 | Dropping an SVG silently removes saved node locks.                                                                                   | packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)         |     – |     0 | medium   |
| D22 | An effect that uses another live effect as its source reopens flattened.                                                             | packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)         |     – |     0 | medium   |
| D23 | Animation base lengths are read in different units from the static shape.                                                            | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)   |     – |     0 | medium   |
| D24 | SVG opacity animations use the initial value when opacity explicitly specifies inherit.                                              | packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)   |     – |     0 | medium   |
| D25 | Imported marker registrations survive disposal of their scenes.                                                                      | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)         |     – |     0 | medium   |
| D26 | A hidden symbol instance is discarded even when hidden content is kept.                                                              | packages/svg/src/use.ts:56 (parseUse)                        |     – |     0 | low      |
| D27 | Symbol branch of use skips systemLanguage/requiredExtensions checks, so a symbol with failing conditions still imports               | packages/svg/src/use.ts:55                                   |     – |     0 | low      |
| D28 | A restarted text line with inherited x is read as a baseline shift.                                                                  | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)  |     – |     0 | medium   |
| D29 | Trailing hard line breaks disappear when text is reopened.                                                                           | packages/svg/src/tspanLines.ts:189 (joinLines)               |     – |     0 | medium   |
| D30 | Explicit blank lines vanish when serialized pitch rounds to zero.                                                                    | packages/svg/src/tspanLines.ts:124 (startsLine)              |     – |     0 | low      |
| D31 | Unmeasured export leaves carriage-return and Unicode hard breaks inside one SVG text chunk                                           | packages/svg/src/tspanLines.ts:60 (linesXml)                 |     – |     0 | medium   |
| D32 | Export can emit a blank-line count that its own importer discards                                                                    | packages/svg/src/tspanLines.ts:54 (linesXml)                 |     – |     0 | low      |
| D33 | Finite transform arguments can yield a nonfinite matrix with no warning                                                              | packages/svg/src/transform.ts:113 (parseTransform)           |     – |     0 | low      |
| D34 | Empty positioned spans move the imported text pen                                                                                    | packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine)  |     – |     0 | medium   |
| D35 | A horizontal reposition after a raised span is read as a spurious line break                                                         | packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)  |     – |     0 | medium   |
| D36 | Averaging uneven line pitch counts a multi-line step as one sample                                                                   | packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)  |     – |     0 | low      |
| D37 | Trimmed pixel-unit dashes take their phase from the unscaled path length                                                             | packages/svg/src/trimmedStroke.ts:58 (strokeRuns)            |     – |     0 | medium   |
| D38 | Serializing a matrix rounds small scale factors to zero                                                                              | packages/svg/src/transform.ts:180 (formatMatrix)             |     – |     0 | low      |
| D39 | Scaling close to 1 can be silently dropped when a matrix is read as a pure rotation                                                  | packages/svg/src/transform.ts:159 (decomposeRotation)        |     – |     0 | low      |
| D40 | Marked outlined strokes restart a global trim in each subpath instead of trimming across the whole path                              | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)         |     – |     0 | medium   |
| D41 | Outlined trimmed strokes reopen on import with the entire stroke visible, losing the trim                                            | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)         |     – |     0 | medium   |
| D42 | SVG import accepts and applies transform functions whose names are wrongly capitalized                                               | packages/svg/src/transform.ts:102 (parseTransform)           |     – |     0 | low      |
| D43 | A trimmed stroke loses its ID when split from the fill.                                                                              | packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)         |     – |     0 | medium   |
| D44 | Initial blank lines lose the font's half-leading in live SVG text.                                                                   | packages/svg/src/tspanLines.ts:47 (linesXml)                 |     – |     0 | low      |
| D45 | Transform parsing accepts a trailing comma.                                                                                          | packages/svg/src/transform.ts:37 (parseTransform)            |     – |     0 | low      |
| D46 | Nested positioning lists misindex glyphs across a whitespace-mode override                                                           | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)       |     – |     0 | medium   |
| D47 | white-space:initial inherits whitespace preservation from its parent instead of resetting to the initial value                       | packages/svg/src/textWhitespace.ts:17 (preservesSpace)       |     – |     0 | medium   |
| D48 | A text instance ignores white-space set on its use element                                                                           | packages/svg/src/textWhitespace.ts:16 (preservesSpace)       |     – |     0 | medium   |
| D49 | Outlining text removes its exported ID and animation decoration.                                                                     | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)        |     – |     0 | medium   |
| D50 | Outlining rotated text rotates its document-space gradient                                                                           | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     3 |     1 | medium   |
| D51 | Outlining text drops the default black fill                                                                                          | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     – |     0 | medium   |
| D52 | Outlining stretched text silently changes its radial gradient                                                                        | packages/svg/src/textOutlines.ts:28 (svgTextOutlines)        |     – |     0 | medium   |
| D53 | The multiply helper's documentation states the transform order backwards                                                             | packages/svg/src/transform.ts:12 (multiply)                  |     1 |     2 | low      |
| D54 | An element ID containing a CSS-looking fragment swallows ordinary animation targets                                                  | packages/svg/src/transformTarget.ts:12 (transformSplit)      |     1 |     3 | medium   |
| D55 | An explicit full stroke trim makes a filled path fail animated path export                                                           | packages/svg/src/trimmedStroke.ts:32 (withTrimDrawn)         |     1 |     1 | medium   |
| D56 | A CRLF split across styled runs exports as two line steps instead of one                                                             | packages/svg/src/tspanLines.ts:88 (linesXml)                 |     1 |     5 | medium   |
| D57 | A long blank span advances the browser pen by only its last chunk                                                                    | packages/svg/src/tspanLines.ts:70 (linesXml)                 |     1 |     5 | low      |
| D58 | The path node type accepts a rotation that framed export silently discards                                                           | packages/svg/src/types.ts:125 (SvgPathNode)                  |     1 |     4 | low      |
| D59 | An explicitly positioned nonbreaking space fails to establish the first baseline                                                     | packages/svg/src/tspanLines.ts:153 (LineTracker.land)        |     1 |     1 | low      |
| D60 | Non-scaling dash phase is measured on the wrong rounded corner under an uneven scale                                                 | packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)         |     2 |     4 | medium   |
| D61 | The vertical alignment documentation omits live SVG layout placement                                                                 | packages/svg/src/types.ts:218 (SvgTextNode.verticalAlign)    |     2 |     1 | low      |
| D62 | Outlining text silently makes its fill animation ineffective                                                                         | packages/svg/src/textOutlines.ts:31 (svgTextOutlines)        |     2 |     2 | medium   |
| D63 | Trimmed rotated paths can inherit an ancestor's fill instead of their resolved fill                                                  | packages/svg/src/trimmedStroke.ts:38 (withTrimDrawn)         |     3 |     1 | medium   |
| D64 | Collapsed leading whitespace can move the first visible glyph vertically                                                             | packages/svg/src/tspanLines.ts:177 (LineTracker.startsLine)  |     3 |     1 | medium   |
| D65 | Outlines of unevenly scaled text trim a screen-width stroke along the stretched glyph                                                | packages/svg/src/textOutlines.ts:35 (svgTextOutlines)        |     4 |     2 | low      |
| D66 | A stated zero-distance line step is left out of the mean line pitch                                                                  | packages/svg/src/tspanLines.ts:192 (LineTracker.startsLine)  |     5 |     1 | low      |
| D67 | The two-keyword form of CSS white-space loses preserved spaces                                                                       | packages/svg/src/textWhitespace.ts:22 (preservesSpace)       |     5 |     1 | low      |
