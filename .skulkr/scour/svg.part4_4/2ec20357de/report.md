# svg.part4_4: saturation

Repeated blind reviews of the area `svg.part4_4` (10 files, 915 lines) at the frozen commit
`2ec20357de`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report svg.part4_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  10 |       13 |  13 |   0 |          – |      – |        – | $0.59 |    $0.05 |     2.5 |
|   2 | codex  |       12 |   6 |       19 |  12 |   7 |       24.1 |    5.1 |    21.3% | $0.67 |    $0.07 |     3.9 |
|   3 | codex  |       13 |   1 |       20 |   8 |   6 |       23.6 |    3.6 |    12.0% | $0.52 |    $0.09 |     4.2 |
|   4 | codex  |        5 |   5 |       25 |  13 |   6 |       35.6 |   10.6 |    23.1% | $0.35 |    $0.08 |     1.5 |
|   5 | codex  |        7 |   3 |       28 |  12 |  10 |       33.8 |    5.8 |    16.9% | $0.48 |    $0.09 |     2.2 |
|   6 | codex  |        6 |   3 |       31 |  15 |   7 |       44.4 |   13.4 |    22.6% | $0.42 |    $0.10 |     1.8 |
|   7 | codex  |        9 |   5 |       36 |  19 |   7 |       58.1 |   22.1 |    26.0% | $0.52 |    $0.10 |     2.4 |
|   8 | codex  |        6 |   1 |       37 |  20 |   6 |       66.2 |   29.2 |    25.9% | $0.44 |    $0.11 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        14 |       48 |        8.0 |   58.0 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215 |     1 |     2 | medium   |
| D2  | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)          |     1 |     3 | medium   |
| D3  | Live SVG warming misses the font face used to place text on its first baseline.                                                      | packages/svg/src/warm.ts:31 (svgNeeds)                       |     1 |     1 | medium   |
| D4  | Declared namespace metadata loses mixed text content and the ordering of sibling elements.                                           | packages/svg/src/types.ts:21 (NamespaceMeta)                 |     1 |     3 | medium   |
| D5  | Looking up an animation's base value brings back presentation attributes that had been reverted.                                     | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)   |     1 |     2 | medium   |
| D6  | Import registers markers permanently even when the drafts that use them are dropped.                                                 | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)         |     1 |     2 | medium   |
| D7  | When an SVG is dropped, fitting and centering ignore any content that lies outside a mark's pose.                                    | packages/svg/src/unpackFiles.ts:93 (unpackSvgFiles)          |     1 |     1 | medium   |
| D8  | Animations lose the underlying color of paints set to currentColor.                                                                  | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)   |     1 |     3 | medium   |
| D9  | Animations lose font-relative stroke widths as their base value.                                                                     | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)   |     1 |     3 | medium   |
| D10 | A symbol's own opacity is dropped when the symbol is instanced through use.                                                          | packages/svg/src/use.ts:75 (parseUse)                        |     1 |     3 | medium   |
| D11 | Reused geometry resolves percentages against the definition's viewport instead of the one where it is used.                          | packages/svg/src/use.ts:72 (parseUse)                        |     1 |     2 | medium   |
| D12 | Once the use budget is used up, each rejected target's descendants are still walked.                                                 | packages/svg/src/use.ts:61 (parseUse)                        |     1 |     1 | medium   |
| D13 | Failed outline loads are not reported to the warming diagnostic sink.                                                                | packages/svg/src/warm.ts:79 (warmSvg)                        |     1 |     3 | medium   |
| D14 | Page backgrounds inside page groups are imported as editable scene marks instead of being treated as the page background             | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)         |     2 |     1 | medium   |
| D15 | A symbol's own fill is replaced by the enclosing group's fill when the symbol is instanced through use                               | packages/svg/src/use.ts:75 (parseUse)                        |     2 |     1 | medium   |
| D16 | A symbol's own transform is discarded when the symbol is referenced through use                                                      | packages/svg/src/use.ts:74 (parseUse)                        |     2 |     2 | medium   |
| D17 | A scaled use loses the scaled width of strokes it inherits from an enclosing group                                                   | packages/svg/src/use.ts:53 (parseUse)                        |     2 |     1 | medium   |
| D18 | Warm-up can reject on a paint that the serializer removes from the output                                                            | packages/svg/src/warm.ts:24 (svgNeeds)                       |     2 |     2 | medium   |
| D19 | An empty import can silently use up a slot in the drop cascade                                                                       | packages/svg/src/unpackFiles.ts:112 (unpackSvgFiles)         |     2 |     1 | low      |
| D20 | SVG file ingestion ignores the character encoding named in the XML declaration, so a file in a non-UTF-8 encoding is decoded wrongly | packages/svg/src/unpackFiles.ts:23 (readFileText)            |     3 |     1 | low      |
| D21 | Outlining text removes its exported ID and animation decoration.                                                                     | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)        |     – |     0 | medium   |
| D22 | A restarted text line with inherited x is read as a baseline shift.                                                                  | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)  |     – |     0 | medium   |
| D23 | Trailing hard line breaks disappear when text is reopened.                                                                           | packages/svg/src/tspanLines.ts:189 (joinLines)               |     – |     0 | medium   |
| D24 | Explicit blank lines vanish when serialized pitch rounds to zero.                                                                    | packages/svg/src/tspanLines.ts:124 (startsLine)              |     – |     0 | low      |
| D25 | Embedded fallback fonts are declared under font-family names the text cannot match                                                   | packages/svg/src/textModes.ts:121 (fontFacesXml)             |     – |     0 | medium   |
| D26 | Outlining rotated text rotates its document-space gradient                                                                           | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     – |     0 | medium   |
| D27 | Embedding a substituted face suppresses synthetic bold and italic                                                                    | packages/svg/src/textModes.ts:80 (withTextMode)              |     – |     0 | medium   |
| D28 | Unmeasured export leaves carriage-return and Unicode hard breaks inside one SVG text chunk                                           | packages/svg/src/tspanLines.ts:60 (linesXml)                 |     – |     0 | medium   |
| D29 | Export can emit a blank-line count that its own importer discards                                                                    | packages/svg/src/tspanLines.ts:54 (linesXml)                 |     – |     0 | low      |
| D30 | Nested positioning lists misindex glyphs across a whitespace-mode override                                                           | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)       |     – |     0 | medium   |
| D31 | Finite transform arguments can yield a nonfinite matrix with no warning                                                              | packages/svg/src/transform.ts:113 (parseTransform)           |     – |     0 | low      |
| D32 | Empty positioned spans move the imported text pen                                                                                    | packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine)  |     – |     0 | medium   |
| D33 | A horizontal reposition after a raised span is read as a spurious line break                                                         | packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)  |     – |     0 | medium   |
| D34 | Averaging uneven line pitch counts a multi-line step as one sample                                                                   | packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)  |     – |     0 | low      |
| D35 | Trimmed pixel-unit dashes take their phase from the unscaled path length                                                             | packages/svg/src/trimmedStroke.ts:58 (strokeRuns)            |     – |     0 | medium   |
| D36 | Serializing a matrix rounds small scale factors to zero                                                                              | packages/svg/src/transform.ts:180 (formatMatrix)             |     – |     0 | low      |
| D37 | Scaling close to 1 can be silently dropped when a matrix is read as a pure rotation                                                  | packages/svg/src/transform.ts:159 (decomposeRotation)        |     – |     0 | low      |
| D38 | Shrink-to-fit text keeps its original inherited stroke width instead of scaling it with the fitted text                              | packages/svg/src/textModes.ts:111 (settled)                  |     – |     0 | medium   |
| D39 | Marked outlined strokes restart a global trim in each subpath instead of trimming across the whole path                              | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)         |     – |     0 | medium   |
| D40 | Outlined trimmed strokes reopen on import with the entire stroke visible, losing the trim                                            | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)         |     – |     0 | medium   |
| D41 | SVG import accepts and applies transform functions whose names are wrongly capitalized                                               | packages/svg/src/transform.ts:102 (parseTransform)           |     – |     0 | low      |
| D42 | A trimmed stroke loses its ID when split from the fill.                                                                              | packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)         |     – |     0 | medium   |
| D43 | Initial blank lines lose the font's half-leading in live SVG text.                                                                   | packages/svg/src/tspanLines.ts:47 (linesXml)                 |     – |     0 | low      |
| D44 | Transform parsing accepts a trailing comma.                                                                                          | packages/svg/src/transform.ts:37 (parseTransform)            |     – |     0 | low      |
| D45 | Automatic live-text bounds can crop glyph ink that extends outside its line box                                                      | packages/svg/src/textBounds.ts:20 (textInkBox)               |     – |     0 | medium   |
| D46 | Shrinking a text transform also shrinks the viewBox allowance for a pixel-unit stroke                                                | packages/svg/src/textBounds.ts:28 (textInkBox)               |     – |     0 | medium   |
| D47 | Automatic text bounds throw for long lists of styled runs                                                                            | packages/svg/src/textBounds.ts:28 (textInkBox)               |     – |     0 | low      |
| D48 | Round-trip normalization flags sub-micro-unit differences as regressions                                                             | packages/svg/src/testing/roundTrip.ts:70 (round)             |     – |     0 | low      |
| D49 | Round-trip normalization hides changes to whether an open path is filled                                                             | packages/svg/src/testing/roundTrip.ts:87 (normalizeOutline)  |     – |     0 | low      |
| D50 | A single SVG text direction loses per-paragraph auto alignment                                                                       | packages/svg/src/textAnchor.ts:7 (svgDirection)              |     – |     0 | medium   |
| D51 | The default viewBox follows the text box and crops unwrapped lines that run past it                                                  | packages/svg/src/textBounds.ts:19 (textInkBox)               |     – |     0 | medium   |
| D52 | Stroke reach ignores square dash caps, so they can extend past the automatic text viewBox                                            | packages/svg/src/textBounds.ts:38 (strokeReach)              |     – |     0 | low      |
| D53 | Valid CSS-wide resets fail @supports declaration tests                                                                               | packages/svg/src/supports.ts:27 (evaluateSupports)           |     – |     0 | medium   |
| D54 | Private gradient dispatch depends on the namespace prefix chosen by the writer                                                       | packages/svg/src/svgTag.ts:13 (tagOf)                        |     – |     0 | medium   |
| D55 | Reopening into an existing paged scene ignores the saved page association                                                            | packages/svg/src/testing/documentScene.ts:44 (reopened)      |     – |     0 | low      |
| D56 | Document test helper returns content in insertion order instead of tree order after a reorder                                        | packages/svg/src/testing/documentScene.ts:51 (contentOf)     |     – |     0 | low      |
| D57 | An @supports condition whose outer group is never closed can be accepted as true                                                     | packages/svg/src/supports.ts:24 (evaluateSupports)           |     – |     0 | low      |
| D58 | white-space:initial inherits whitespace preservation from its parent instead of resetting to the initial value                       | packages/svg/src/textWhitespace.ts:17 (preservesSpace)       |     4 |     5 | medium   |
| D59 | Font embedding overwrites distinct fallback faces that share the same missing first family                                           | packages/svg/src/textModes.ts:89 (withTextMode)              |     4 |     4 | medium   |
| D60 | Round-trip comparison can accept coordinates that are farther apart than its tolerance                                               | packages/svg/src/testing/roundTrip.ts:153 (normalizePair)    |     4 |     4 | low      |
| D61 | Outlining text drops the default black fill                                                                                          | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     4 |     1 | medium   |
| D62 | An element in a foreign namespace can be taken for a Weasel gradient                                                                 | packages/svg/src/svgTag.ts:28 (tagOf)                        |     4 |     5 | medium   |
| D63 | Direct @supports queries reject declarations that contain CSS comments                                                               | packages/svg/src/supports.ts:24 (evaluateSupports)           |     5 |     1 | low      |
| D64 | Automatic bounds omit glyph overhang for live text exported without a layout callback                                                | packages/svg/src/textBounds.ts:37 (textInkBox)               |     5 |     1 | medium   |
| D65 | Automatic bounds bottom-align text that live SVG writes at the top, so the box does not match the drawn text                         | packages/svg/src/textBounds.ts:28 (textInkBox)               |     5 |     1 | medium   |
| D66 | A text layout callback that declines a node suppresses the fallback bounds for that text                                             | packages/svg/src/textBounds.ts:28 (textInkBox)               |     6 |     3 | medium   |
| D67 | An @supports declaration test accepts a value that contains a second declaration                                                     | packages/svg/src/supports.ts:27 (evaluateSupports)           |     6 |     1 | low      |
| D68 | Automatic direction becomes fixed RTL when a label with mixed-direction paragraphs is reopened                                       | packages/svg/src/textAnchor.ts:10 (svgDirection)             |     6 |     1 | medium   |
| D69 | A text instance loses the language set on its use element                                                                            | packages/svg/src/textLang.ts:13 (inheritedLang)              |     7 |     1 | medium   |
| D70 | A text instance ignores white-space set on its use element                                                                           | packages/svg/src/textWhitespace.ts:16 (preservesSpace)       |     7 |     1 | medium   |
| D71 | An empty run can force a whole label out of embed mode                                                                               | packages/svg/src/textModes.ts:31 (requestedFaces)            |     7 |     1 | low      |
| D72 | An @supports guard rejects the marker shorthand that the cascade honors                                                              | packages/svg/src/supports.ts:27 (evaluateSupports)           |     7 |     1 | medium   |
| D73 | Outlining stretched text silently changes its radial gradient                                                                        | packages/svg/src/textOutlines.ts:28 (svgTextOutlines)        |     7 |     1 | medium   |
| D74 | A supported revert declaration fails its @supports feature query                                                                     | packages/svg/src/supports.ts:27 (evaluateSupports)           |     8 |     1 | low      |
| D75 | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                             | packages/svg/src/stylesheet.ts:127 (parseRuleList)           |     – |     0 | low      |
| D76 | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                                | packages/svg/src/stylesheet.ts:169 (parseRuleList)           |     – |     0 | medium   |
| D77 | Stylesheet parsing rewrites delimiter-like text inside strings.                                                                      | packages/svg/src/stylesheet.ts:92 (parseStylesheet)          |     – |     0 | low      |
| D78 | Keyframes inside an unmet container query can override active keyframes                                                              | packages/svg/src/stylesheet.ts:156 (parseRuleList)           |     – |     0 | medium   |
| D79 | Escaped commas in class selectors split the rule                                                                                     | packages/svg/src/stylesheet.ts:168 (parseRuleList)           |     – |     0 | low      |
| D80 | Escaped @layer identifiers cause their whole blocks to be dropped                                                                    | packages/svg/src/stylesheet.ts:105 (layerNames)              |     – |     0 | low      |
| D81 | Valid layer names that start with a double hyphen cause the rules in that layer to be dropped                                        | packages/svg/src/stylesheet.ts:102 (layerNames)              |     – |     0 | low      |
| D82 | An escaped dot in a layer name collides with a sublayer                                                                              | packages/svg/src/stylesheet.ts:48 (CascadeLayers.declare)    |     – |     0 | low      |
| D83 | A comment inside a compound selector turns it into a descendant selector                                                             | packages/svg/src/stylesheet.ts:94 (parseStylesheet)          |     – |     0 | low      |
| D84 | A layered keyframes definition can override the unlayered definition                                                                 | packages/svg/src/stylesheet.ts:163 (parseRuleList)           |     – |     0 | medium   |
| D85 | An import URL with a semicolon prevents reporting later imports                                                                      | packages/svg/src/stylesheet.ts:133 (parseRuleList)           |     – |     0 | low      |
| D86 | An escaped keyframes declaration cannot be found by its plain name                                                                   | packages/svg/src/stylesheet.ts:192 (unquoted)                |     – |     0 | low      |
| D87 | An escaped at-rule name drops its active styles                                                                                      | packages/svg/src/stylesheet.ts:114 (AT_RULE)                 |     – |     0 | low      |
| D88 | Nested positioning lists misindex glyphs across a whitespace-mode override                                                           | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)       |     – |     0 | medium   |
| D89 | white-space:initial inherits whitespace preservation from its parent instead of resetting to the initial value                       | packages/svg/src/textWhitespace.ts:17 (preservesSpace)       |     – |     0 | medium   |
| D90 | A text instance ignores white-space set on its use element                                                                           | packages/svg/src/textWhitespace.ts:16 (preservesSpace)       |     – |     0 | medium   |
| D91 | Outlining text removes its exported ID and animation decoration.                                                                     | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)        |     – |     0 | medium   |
| D92 | Outlining rotated text rotates its document-space gradient                                                                           | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     – |     0 | medium   |
| D93 | Outlining text drops the default black fill                                                                                          | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)        |     – |     0 | medium   |
| D94 | Outlining stretched text silently changes its radial gradient                                                                        | packages/svg/src/textOutlines.ts:28 (svgTextOutlines)        |     – |     0 | medium   |
| D95 | Outlining text silently makes its fill animation ineffective                                                                         | packages/svg/src/textOutlines.ts:31 (svgTextOutlines)        |     – |     0 | medium   |
| D96 | Outlines of unevenly scaled text trim a screen-width stroke along the stretched glyph                                                | packages/svg/src/textOutlines.ts:35 (svgTextOutlines)        |     – |     0 | low      |
| D97 | The two-keyword form of CSS white-space loses preserved spaces                                                                       | packages/svg/src/textWhitespace.ts:22 (preservesSpace)       |     – |     0 | low      |
