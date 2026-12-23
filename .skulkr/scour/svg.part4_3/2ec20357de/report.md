# svg.part4_3: saturation

Repeated blind reviews of the area `svg.part4_3` (7 files, 948 lines) at the frozen commit
`2ec20357de`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D70 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report svg.part4_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       17 |  15 |       17 |  17 |   0 |          – |      – |        – | $0.69 |    $0.04 |     3.4 |
|   2 | codex  |       17 |   5 |       22 |  10 |  12 |       24.1 |    2.1 |     8.7% | $0.70 |    $0.06 |     4.5 |
|   3 | codex  |       19 |   5 |       27 |  11 |   6 |       33.7 |    6.7 |    13.4% | $0.76 |    $0.08 |     5.3 |
|   4 | codex  |       14 |  13 |       40 |  24 |   6 |       76.0 |   36.0 |    31.2% | $0.69 |    $0.07 |     4.1 |
|   5 | codex  |        8 |   2 |       42 |  20 |  12 |       55.3 |   13.3 |    20.8% | $0.38 |    $0.08 |     1.7 |
|   6 | codex  |        8 |   3 |       45 |  22 |   9 |       67.4 |   22.4 |    23.1% | $0.37 |    $0.08 |     1.8 |
|   7 | codex  |        9 |   2 |       47 |  22 |  10 |       67.7 |   20.7 |    21.0% | $0.39 |    $0.08 |     2.1 |
|   8 | codex  |       15 |   7 |       54 |  27 |   9 |       89.4 |   35.4 |    23.3% | $0.61 |    $0.09 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       27 |       61.1 |   34.1 |    27.6% |       – |
| all sources | Chao2     |        14 |       66 |        8.0 |   53.7 |    24.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                      | where                                                         | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | Outlining text removes its exported ID and animation decoration.                                                            | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)         |     1 |     3 | medium   |
| D2  | A restarted text line with inherited x is read as a baseline shift.                                                         | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)   |     – |     0 | medium   |
| D3  | Trailing hard line breaks disappear when text is reopened.                                                                  | packages/svg/src/tspanLines.ts:189 (joinLines)                |     – |     0 | medium   |
| D4  | Explicit blank lines vanish when serialized pitch rounds to zero.                                                           | packages/svg/src/tspanLines.ts:124 (startsLine)               |     1 |     2 | low      |
| D5  | Embedded fallback fonts are declared under font-family names the text cannot match                                          | packages/svg/src/textModes.ts:121 (fontFacesXml)              |     1 |     3 | medium   |
| D6  | Outlining rotated text rotates its document-space gradient                                                                  | packages/svg/src/textOutlines.ts:25 (svgTextOutlines)         |     1 |     1 | medium   |
| D7  | Embedding a substituted face suppresses synthetic bold and italic                                                           | packages/svg/src/textModes.ts:80 (withTextMode)               |     1 |     3 | medium   |
| D8  | Automatic live-text bounds can crop glyph ink that extends outside its line box                                             | packages/svg/src/textBounds.ts:20 (textInkBox)                |     1 |     2 | medium   |
| D9  | Shrinking a text transform also shrinks the viewBox allowance for a pixel-unit stroke                                       | packages/svg/src/textBounds.ts:28 (textInkBox)                |     1 |     3 | medium   |
| D10 | Automatic text bounds throw for long lists of styled runs                                                                   | packages/svg/src/textBounds.ts:28 (textInkBox)                |     1 |     3 | low      |
| D11 | Unmeasured export leaves carriage-return and Unicode hard breaks inside one SVG text chunk                                  | packages/svg/src/tspanLines.ts:60 (linesXml)                  |     1 |     3 | medium   |
| D12 | Export can emit a blank-line count that its own importer discards                                                           | packages/svg/src/tspanLines.ts:54 (linesXml)                  |     1 |     3 | low      |
| D13 | Nested positioning lists misindex glyphs across a whitespace-mode override                                                  | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)        |     1 |     3 | medium   |
| D14 | Finite transform arguments can yield a nonfinite matrix with no warning                                                     | packages/svg/src/transform.ts:113 (parseTransform)            |     1 |     2 | low      |
| D15 | Empty positioned spans move the imported text pen                                                                           | packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine)   |     1 |     3 | medium   |
| D16 | A horizontal reposition after a raised span is read as a spurious line break                                                | packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)   |     1 |     1 | medium   |
| D17 | Averaging uneven line pitch counts a multi-line step as one sample                                                          | packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)   |     1 |     3 | low      |
| D18 | Trimmed pixel-unit dashes take their phase from the unscaled path length                                                    | packages/svg/src/trimmedStroke.ts:58 (strokeRuns)             |     1 |     2 | medium   |
| D19 | Round-trip normalization flags sub-micro-unit differences as regressions                                                    | packages/svg/src/testing/roundTrip.ts:70 (round)              |     1 |     1 | low      |
| D20 | Round-trip normalization hides changes to whether an open path is filled                                                    | packages/svg/src/testing/roundTrip.ts:87 (normalizeOutline)   |     2 |     1 | low      |
| D21 | Serializing a matrix rounds small scale factors to zero                                                                     | packages/svg/src/transform.ts:180 (formatMatrix)              |     2 |     1 | low      |
| D22 | Scaling close to 1 can be silently dropped when a matrix is read as a pure rotation                                         | packages/svg/src/transform.ts:159 (decomposeRotation)         |     2 |     2 | low      |
| D23 | A single SVG text direction loses per-paragraph auto alignment                                                              | packages/svg/src/textAnchor.ts:7 (svgDirection)               |     2 |     2 | medium   |
| D24 | The default viewBox follows the text box and crops unwrapped lines that run past it                                         | packages/svg/src/textBounds.ts:19 (textInkBox)                |     2 |     1 | medium   |
| D25 | Shrink-to-fit text keeps its original inherited stroke width instead of scaling it with the fitted text                     | packages/svg/src/textModes.ts:111 (settled)                   |     3 |     1 | medium   |
| D26 | Marked outlined strokes restart a global trim in each subpath instead of trimming across the whole path                     | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)          |     3 |     1 | medium   |
| D27 | Outlined trimmed strokes reopen on import with the entire stroke visible, losing the trim                                   | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)          |     3 |     1 | medium   |
| D28 | Stroke reach ignores square dash caps, so they can extend past the automatic text viewBox                                   | packages/svg/src/textBounds.ts:38 (strokeReach)               |     3 |     1 | low      |
| D29 | SVG import accepts and applies transform functions whose names are wrongly capitalized                                      | packages/svg/src/transform.ts:102 (parseTransform)            |     3 |     1 | low      |
| D30 | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                    | packages/svg/src/stylesheet.ts:127 (parseRuleList)            |     – |     0 | low      |
| D31 | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                       | packages/svg/src/stylesheet.ts:169 (parseRuleList)            |     – |     0 | medium   |
| D32 | Stylesheet parsing rewrites delimiter-like text inside strings.                                                             | packages/svg/src/stylesheet.ts:92 (parseStylesheet)           |     – |     0 | low      |
| D33 | An outline with private markers can lose the stroke on reimport                                                             | packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke) |     – |     0 | medium   |
| D34 | A nonfinite dash becomes a solid shaft after an SVG round trip                                                              | packages/svg/src/strokeOutlineSvg.ts:76 (outlinedStrokeAttrs) |     – |     0 | medium   |
| D35 | Keyframes inside an unmet container query can override active keyframes                                                     | packages/svg/src/stylesheet.ts:156 (parseRuleList)            |     4 |     1 | medium   |
| D36 | Escaped commas in class selectors split the rule                                                                            | packages/svg/src/stylesheet.ts:168 (parseRuleList)            |     – |     0 | low      |
| D37 | Valid CSS-wide resets fail @supports declaration tests                                                                      | packages/svg/src/supports.ts:27 (evaluateSupports)            |     – |     0 | medium   |
| D38 | Private gradient dispatch depends on the namespace prefix chosen by the writer                                              | packages/svg/src/svgTag.ts:13 (tagOf)                         |     – |     0 | medium   |
| D39 | Outlined strokes repaint fixed-color marker heads in the shaft color                                                        | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)   |     – |     0 | medium   |
| D40 | An outlined non-scaling stroke scales with its SVG                                                                          | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)   |     – |     0 | medium   |
| D41 | Reopening into an existing paged scene ignores the saved page association                                                   | packages/svg/src/testing/documentScene.ts:44 (reopened)       |     – |     0 | low      |
| D42 | Outlined strokes lose their trim when the SVG is reopened                                                                   | packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs) |     – |     0 | medium   |
| D43 | Escaped @layer identifiers cause their whole blocks to be dropped                                                           | packages/svg/src/stylesheet.ts:105 (layerNames)               |     – |     0 | low      |
| D44 | Document test helper returns content in insertion order instead of tree order after a reorder                               | packages/svg/src/testing/documentScene.ts:51 (contentOf)      |     – |     0 | low      |
| D45 | A missing per-vertex width shifts later widths onto earlier anchors                                                         | packages/svg/src/strokeOutlineSvg.ts:80 (outlinedStrokeAttrs) |     – |     0 | medium   |
| D46 | Outlined marker geometry is given a stroke whose paint has been stripped                                                    | packages/svg/src/strokeOutlineSvg.ts:97 (kitStroke)           |     – |     0 | low      |
| D47 | Valid layer names that start with a double hyphen cause the rules in that layer to be dropped                               | packages/svg/src/stylesheet.ts:102 (layerNames)               |     – |     0 | low      |
| D48 | An @supports condition whose outer group is never closed can be accepted as true                                            | packages/svg/src/supports.ts:24 (evaluateSupports)            |     – |     0 | low      |
| D49 | Converting a stroke to an outline shifts its bounds-relative gradient stops.                                                | packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)   |     – |     0 | medium   |
| D50 | Escaped functional pseudo-class names get the wrong cascade weight                                                          | packages/svg/src/specificity.ts:71 (specificity)              |     – |     0 | low      |
| D51 | Long SMIL point lists can throw when calculating paced distances                                                            | packages/svg/src/smilValues.ts:108 (distance)                 |     – |     0 | medium   |
| D52 | Invalid branches of forgiving selectors can win the cascade specificity                                                     | packages/svg/src/specificity.ts:38 (maxSpecificity)           |     – |     0 | medium   |
| D53 | CSS dash animations reject uppercase NONE                                                                                   | packages/svg/src/smilValues.ts:72 (smilValue)                 |     – |     0 | medium   |
| D54 | Nonfinite animation sums pass through as clip values                                                                        | packages/svg/src/smilValues.ts:93 (addValues)                 |     – |     0 | low      |
| D55 | A stored dash offset is lost when a solid stroke later animates its dash pattern                                            | packages/svg/src/strokeAttrs.ts:123 (dashAttrs)               |     – |     0 | medium   |
| D56 | Equivalent one- and two-entry dash patterns are treated as incompatible, forcing discrete instead of interpolated animation | packages/svg/src/smilValues.ts:72 (smilValue)                 |     – |     0 | medium   |
| D57 | Dash animation values reject length forms that the static stroke reader accepts                                             | packages/svg/src/smilValues.ts:72 (smilValue)                 |     – |     0 | medium   |
| D58 | Uppercase NONE in an imported display animation is not recognized, so the node stays displayed                              | packages/svg/src/smilValues.ts:78 (smilValue)                 |     – |     0 | low      |
| D59 | Stroke-width animations with em values are dropped, though static SVG import accepts em widths                              | packages/svg/src/smilValues.ts:19 (smilKind)                  |     – |     0 | medium   |
| D60 | SMIL animations of gradient stop offsets reject percentage values                                                           | packages/svg/src/smilValues.ts:20 (smilKind)                  |     – |     0 | medium   |
| D61 | SMIL point-list animations can throw while parsing number lists for large paths                                             | packages/svg/src/smilValues.ts:56 (numberList)                |     – |     0 | low      |
| D62 | Long SMIL dash tracks can throw while 'none' is normalized to zeros                                                         | packages/svg/src/smilValues.ts:86 (withNoneAsZeros)           |     – |     0 | low      |
| D63 | Text strokes silently lose their calligraphic nib                                                                           | packages/svg/src/strokeAttrs.ts:69 (coreStrokeAttrs)          |     – |     0 | medium   |
| D64 | CSS specificity counts part of a hex-escaped class as a type selector.                                                      | packages/svg/src/specificity.ts:10 (identEnd)                 |     – |     0 | low      |
| D65 | SMIL accepts non-finite numbers as animation samples.                                                                       | packages/svg/src/smilValues.ts:32 (number)                    |     – |     0 | low      |
| D66 | SMIL rejects compact transform values that static SVG accepts.                                                              | packages/svg/src/smilValues.ts:83 (transformValue)            |     – |     0 | low      |
| D67 | A solid stroke stays dashed after its dash animation ends.                                                                  | packages/svg/src/smilValues.ts:40 (smilValue)                 |     – |     0 | medium   |
| D68 | SMIL keys reject percentage opacity values.                                                                                 | packages/svg/src/smilValues.ts:33 (number)                    |     – |     0 | medium   |
| D69 | Escaped brackets in attribute selectors corrupt specificity.                                                                | packages/svg/src/specificity.ts:53 (specificity)              |     – |     0 | low      |
| D70 | An empty pathLength removes otherwise valid dashes                                                                          | packages/svg/src/statedLength.ts:10 (withStatedLength)        |     4 |     5 | low      |
| D71 | Export loses the option that disables the varying-width bevel fallback                                                      | packages/svg/src/strokeOutlineSvg.ts:249 (withOutlinedStroke) |     4 |     1 | medium   |
| D72 | An escaped dot in a layer name collides with a sublayer                                                                     | packages/svg/src/stylesheet.ts:48 (CascadeLayers.declare)     |     4 |     5 | low      |
| D73 | A comment inside a compound selector turns it into a descendant selector                                                    | packages/svg/src/stylesheet.ts:94 (parseStylesheet)           |     4 |     2 | low      |
| D74 | CSS dash animation loses the pathLength conversion when it starts                                                           | packages/svg/src/statedLength.ts:12 (withStatedLength)        |     4 |     3 | medium   |
| D75 | Unwrapping an outlined stroke also removes the wrapper's clip                                                               | packages/svg/src/strokeOutlineSvg.ts:205 (unwrapStrokeGroup)  |     4 |     1 | medium   |
| D76 | An outlined marker callback sees a different opacity from the kit renderer                                                  | packages/svg/src/strokeOutlineSvg.ts:142 (kitStroke)          |     4 |     4 | medium   |
| D77 | A CSS transition between none and a dash list is interpolated as numbers                                                    | packages/svg/src/smilValues.ts:115 (dashesAlike)              |     4 |     1 | medium   |
| D78 | A layered keyframes definition can override the unlayered definition                                                        | packages/svg/src/stylesheet.ts:163 (parseRuleList)            |     4 |     5 | medium   |
| D79 | An escaped of keyword loses its selector specificity                                                                        | packages/svg/src/specificity.ts:89 (specificityFor)           |     4 |     3 | low      |
| D80 | An import URL with a semicolon prevents reporting later imports                                                             | packages/svg/src/stylesheet.ts:133 (parseRuleList)            |     4 |     3 | low      |
| D81 | A group with a non-finite dash reads back as a different stroke                                                             | packages/svg/src/strokeAttrs.ts:140 (dashAttrs)               |     4 |     1 | low      |
| D82 | An em-sized viewport in a use instance takes the definition's font size                                                     | packages/svg/src/styleAt.ts:6 (styleAt)                       |     4 |     1 | medium   |
| D83 | An escaped keyframes declaration cannot be found by its plain name                                                          | packages/svg/src/stylesheet.ts:192 (unquoted)                 |     5 |     3 | low      |
| D84 | Malformed animation transform lists are accepted as valid transforms                                                        | packages/svg/src/smilValues.ts:52 (numberList)                |     5 |     1 | low      |
| D85 | SMIL paint keys using currentColor are dropped                                                                              | packages/svg/src/smilValues.ts:78 (smilValue)                 |     6 |     2 | medium   |
| D86 | A dropped pseudo-element branch can still win the cascade specificity                                                       | packages/svg/src/specificity.ts:38 (maxSpecificity)           |     6 |     2 | medium   |
| D87 | A text stroke with a no-line dash exports a solid line                                                                      | packages/svg/src/strokeAttrs.ts:90 (coreStrokeAttrs)          |     6 |     1 | medium   |
| D88 | Two-axis Gaussian blur cannot animate through its numeric pairs                                                             | packages/svg/src/smilValues.ts:26 (smilKind)                  |     7 |     1 | medium   |
| D89 | An outlined stroke at zero width can still paint a solid marker                                                             | packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)      |     7 |     1 | medium   |
| D90 | An outlined marker with its own paint loses even-odd holes                                                                  | packages/svg/src/strokeOutlineSvg.ts:171 (strokeOutlineXml)   |     8 |     1 | medium   |
| D91 | A path loses its calibrated dash lengths when it inherits stroke from a group                                               | packages/svg/src/statedLength.ts:20 (withStatedLength)        |     8 |     1 | medium   |
| D92 | Outlined marker gradients stay aligned to the document instead of turning with the marker                                   | packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)      |     8 |     1 | medium   |
| D93 | A marker's own fill covers the inner half of its line-painted outline                                                       | packages/svg/src/strokeOutlineSvg.ts:175 (strokeOutlineXml)   |     8 |     1 | medium   |
| D94 | A zero-width text stroke disappears on SVG round-trip                                                                       | packages/svg/src/strokeAttrs.ts:78 (coreStrokeAttrs)          |     8 |     1 | low      |
| D95 | An escaped at-rule name drops its active styles                                                                             | packages/svg/src/stylesheet.ts:114 (AT_RULE)                  |     8 |     1 | low      |
| D96 | A marker outline's gradient uses the ring's expanded box instead of the head's box                                          | packages/svg/src/strokeOutlineSvg.ts:193 (ownPaintHeads)      |     8 |     1 | low      |
