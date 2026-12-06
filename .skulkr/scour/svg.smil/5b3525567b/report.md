# svg.smil: saturation

Repeated blind reviews of the area `svg.smil` (46 files, 5052 lines) at the frozen commit
`5b3525567b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report svg.smil` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       34 |  34 |       35 |  35 |   0 |      332.5 |  297.5 |    94.4% | $0.66 |    $0.02 |     4.7 |
|   3 | codex  |       25 |  12 |       47 |  34 |  13 |       76.6 |   29.6 |    41.0% | $0.54 |    $0.03 |     3.2 |
|   4 | codex  |       38 |  16 |       63 |  37 |  16 |       95.1 |   32.1 |    29.0% | $0.80 |    $0.03 |     5.0 |
|   5 | codex  |       38 |  13 |       76 |  41 |  16 |      118.0 |   42.0 |    25.0% | $0.77 |    $0.04 |     4.4 |
|   6 | codex  |       33 |   4 |       80 |  38 |  15 |      120.1 |   40.1 |    19.4% | $0.57 |    $0.04 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       80 |      120.1 |   40.1 |    19.4% |       – |
| all sources | Chao2     |         6 |       80 |        6.0 |   40.1 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215    |     1 |     1 | –        |
| D2  | The automatic viewBox crops live text that overflows its box.                                                                        | packages/svg/src/serializeBounds.ts:24 (svgBoundsOf)            |     2 |     1 | medium   |
| D3  | A text run inherits the dash offset of the stroke it replaces.                                                                       | packages/svg/src/serializeText.ts:224 (strokeResets)            |     2 |     1 | medium   |
| D4  | An animation whose end equals its begin plays for its full duration.                                                                 | packages/svg/src/smil.ts:84 (createTimes)                       |     2 |     4 | medium   |
| D5  | A finite SMIL animation can be silently retargeted to its parent.                                                                    | packages/svg/src/smil.ts:263 (readSmil)                         |     2 |     4 | medium   |
| D6  | Mixed SMIL animation tags are evaluated out of document order.                                                                       | packages/svg/src/smil.ts:251 (readSmil)                         |     2 |     2 | medium   |
| D7  | SMIL display values fail to hide a visible node.                                                                                     | packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)        |     2 |     4 | medium   |
| D8  | A display animation that temporarily shows an initially hidden element leaves it hidden.                                             | packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)        |     2 |     3 | medium   |
| D9  | A color animation cannot paint an initially unfilled shape.                                                                          | packages/svg/src/smilPaints.ts:32 (colorLens)                   |     2 |     5 | medium   |
| D10 | Path interpolation corrupts compact coordinates.                                                                                     | packages/svg/src/smilGeometry.ts:54 (lerpPathData)              |     2 |     5 | medium   |
| D11 | Path interpolation steps between equivalent command lists with different spacing.                                                    | packages/svg/src/smilGeometry.ts:53 (lerpPathData)              |     2 |     3 | medium   |
| D12 | Sampling an empty path leaves the preceding geometry visible.                                                                        | packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)     |     2 |     2 | medium   |
| D13 | CSS specificity counts part of a hex-escaped class as a type selector.                                                               | packages/svg/src/specificity.ts:10 (identEnd)                   |     2 |     3 | low      |
| D14 | Committing a transform after its node is deleted throws.                                                                             | packages/svg/src/smilTransforms.ts:156 (createTransformTargets) |     2 |     1 | medium   |
| D15 | An indefinite set animation drops its value at the start.                                                                            | packages/svg/src/smil.ts:148 (passKeys)                         |     2 |     5 | medium   |
| D16 | A translation animation specified only with by is dropped.                                                                           | packages/svg/src/smil.ts:204 (trackOf)                          |     2 |     2 | medium   |
| D17 | An animation with the default remove behavior fails to restore the authored transform.                                               | packages/svg/src/smil.ts:226 (trackOf)                          |     2 |     3 | medium   |
| D18 | A path morph truncated mid-pass freezes at the previous key.                                                                         | packages/svg/src/smil.ts:224 (trackOf)                          |     2 |     5 | medium   |
| D19 | An invalid from value is silently replaced by the underlying value.                                                                  | packages/svg/src/smil.ts:108 (passValues)                       |     2 |     5 | low      |
| D20 | Geometry interpolation discards an animated path's even-odd fill rule.                                                               | packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)     |     2 |     2 | medium   |
| D21 | The committed points target misreads compact SVG point lists.                                                                        | packages/svg/src/smilGeometry.ts:102 (createGeometryTargets)    |     2 |     2 | low      |
| D22 | An opacity fade can overwrite edits to a text node's runs.                                                                           | packages/svg/src/smilFades.ts:47 (faded)                        |     2 |     1 | medium   |
| D23 | Outlining text removes its exported ID and animation decoration.                                                                     | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)           |     2 |     5 | medium   |
| D24 | A trimmed stroke loses its ID when split from the fill.                                                                              | packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)            |     2 |     3 | medium   |
| D25 | Exporting a selection drops the selected node's inherited paint.                                                                     | packages/svg/src/sceneSvgWalk.ts:137 (sceneSvgNodes)            |     2 |     3 | medium   |
| D26 | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                             | packages/svg/src/stylesheet.ts:127 (parseRuleList)              |     2 |     3 | low      |
| D27 | Dropping an SVG silently removes saved node locks.                                                                                   | packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)            |     2 |     1 | medium   |
| D28 | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)             |     2 |     3 | medium   |
| D29 | Adding a display decoration to a hidden node produces invalid XML.                                                                   | packages/svg/src/serialize.ts:176 (nodeXml)                     |     2 |     4 | medium   |
| D30 | Unsupported path-effect metadata can erase valid fallback artwork.                                                                   | packages/svg/src/sceneMetaEffect.ts:32 (effectOf)               |     2 |     1 | low      |
| D31 | An effect that uses another live effect as its source reopens flattened.                                                             | packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)            |     2 |     2 | medium   |
| D32 | Animation base lengths are read in different units from the static shape.                                                            | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)      |     2 |     1 | medium   |
| D33 | Finite animation repeats expand without a key budget.                                                                                | packages/svg/src/smil.ts:162 (laidOut)                          |     2 |     5 | high     |
| D34 | Same-type transform animations share the last animation's additive mode.                                                             | packages/svg/src/smilShapes.ts:55 (stackOf)                     |     2 |     2 | medium   |
| D35 | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                                | packages/svg/src/stylesheet.ts:169 (parseRuleList)              |     2 |     1 | low      |
| D36 | A stroke-only trim exports with the original untrimmed framing.                                                                      | packages/svg/src/serialize.ts:61 (serializeSvg)                 |     3 |     1 | medium   |
| D37 | SMIL samples can draw shapes with a negative radius.                                                                                 | packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)     |     3 |     1 | medium   |
| D38 | SVG opacity animations use the initial value when opacity explicitly specifies inherit.                                              | packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)      |     3 |     4 | medium   |
| D39 | Stylesheet parsing rewrites delimiter-like text inside strings.                                                                      | packages/svg/src/stylesheet.ts:92 (parseStylesheet)             |     3 |     3 | low      |
| D40 | Live SVG warming misses the font face used to place text on its first baseline.                                                      | packages/svg/src/warm.ts:31 (svgNeeds)                          |     3 |     3 | medium   |
| D41 | Reading the page background ignores opacity on the marked path.                                                                      | packages/svg/src/sceneMetaPages.ts:64 (svgDocumentBackground)   |     3 |     2 | low      |
| D42 | The automatic viewBox can crop a non-scaling stroke when a group scales its geometry down.                                           | packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)            |     3 |     1 | medium   |
| D43 | A truncated discrete animation can throw when its first key falls after its end.                                                     | packages/svg/src/smil.ts:169 (laidOut)                          |     3 |     4 | medium   |
| D44 | A SMIL opacity animation of an inherited fill derives its static factor from the wrong node.                                         | packages/svg/src/smilShapes.ts:86 (animatedFromOf)              |     3 |     2 | medium   |
| D45 | Additive by-only SMIL animations apply the base value twice.                                                                         | packages/svg/src/smil.ts:218 (trackOf)                          |     3 |     3 | medium   |
| D46 | SMIL accepts non-finite numbers as animation samples.                                                                                | packages/svg/src/smilValues.ts:32 (number)                      |     3 |     1 | low      |
| D47 | A decorated stylesheet containing a CDATA terminator makes the serialized SVG malformed.                                             | packages/svg/src/serialize.ts:95 (serializeSvg)                 |     3 |     2 | low      |
| D48 | The automatic viewBox ignores clipping imposed by ancestors.                                                                         | packages/svg/src/serializeBounds.ts:20 (svgBoundsOf)            |     4 |     2 | medium   |
| D49 | The automatic viewBox can crop text converted to outlines.                                                                           | packages/svg/src/serialize.ts:61 (serializeSvg)                 |     4 |     1 | medium   |
| D50 | Imported marker registrations survive disposal of their scenes.                                                                      | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     4 |     2 | medium   |
| D51 | Paced SMIL animations incorrectly honor keyTimes.                                                                                    | packages/svg/src/smil.ts:130 (passKeys)                         |     4 |     3 | medium   |
| D52 | A hidden symbol instance is discarded even when hidden content is kept.                                                              | packages/svg/src/use.ts:56 (parseUse)                           |     4 |     1 | low      |
| D53 | Decoration can rename the element ID that associates SVG content with its animations.                                                | packages/svg/src/serialize.ts:166 (nodeXml)                     |     4 |     1 | medium   |
| D54 | Seating arrowheads shifts the coordinates of the shaft's bounds-relative paint.                                                      | packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)            |     4 |     3 | medium   |
| D55 | Animating a group's fill opacity incorrectly fades descendant images.                                                                | packages/svg/src/smilFades.ts:53 (faded)                        |     4 |     1 | medium   |
| D56 | Animating a group's stroke width skips translucent children that inherit it.                                                         | packages/svg/src/smilBinder.ts:142 (own)                        |     4 |     1 | medium   |
| D57 | SMIL rejects compact transform values that static SVG accepts.                                                                       | packages/svg/src/smilValues.ts:83 (transformValue)              |     4 |     2 | low      |
| D58 | Region export renders a derived mark's stored path when its derivation is missing.                                                   | packages/svg/src/sceneSvgWalk.ts:170 (sceneSvgNodes)            |     4 |     1 | medium   |
| D59 | The automatic viewBox crops visible text stroke extending beyond the text box.                                                       | packages/svg/src/serializeBounds.ts:31 (svgBoundsOf)            |     4 |     3 | medium   |
| D60 | Initial blank lines lose the font's half-leading in live SVG text.                                                                   | packages/svg/src/tspanLines.ts:47 (linesXml)                    |     4 |     1 | low      |
| D61 | Sampling a non-numeric SMIL track between discrete keys can throw.                                                                   | packages/svg/src/smil.ts:228 (trackOf)                          |     4 |     1 | medium   |
| D62 | A malformed points list draws coordinates beyond the first error.                                                                    | packages/svg/src/shapes.ts:103 (parsePoints)                    |     4 |     1 | low      |
| D63 | Converting a stroke to an outline shifts its bounds-relative gradient stops.                                                         | packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)     |     4 |     2 | medium   |
| D64 | Animated zero-width rectangles can remain visible as stroked lines.                                                                  | packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)     |     5 |     1 | medium   |
| D65 | Dotted element IDs can be mistaken for transform track names.                                                                        | packages/svg/src/smilBinder.ts:129 (svgClipBinder)              |     5 |     1 | medium   |
| D66 | A solid stroke stays dashed after its dash animation ends.                                                                           | packages/svg/src/smilValues.ts:40 (smilValue)                   |     5 |     1 | medium   |
| D67 | A restarted text line with inherited x is read as a baseline shift.                                                                  | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)     |     5 |     1 | medium   |
| D68 | Delayed finite SMIL tracks show their first key before begin.                                                                        | packages/svg/src/smil.ts:286 (readSmil)                         |     5 |     1 | medium   |
| D69 | A to-only transform animation is discarded even when its static transform has the same type.                                         | packages/svg/src/smil.ts:204 (trackOf)                          |     5 |     2 | medium   |
| D70 | A zero starting fill opacity discards the color's separate alpha.                                                                    | packages/svg/src/smilFades.ts:87 (createFadeTargets)            |     5 |     1 | medium   |
| D71 | Trailing hard line breaks disappear when text is reopened.                                                                           | packages/svg/src/tspanLines.ts:189 (joinLines)                  |     5 |     1 | medium   |
| D72 | SMIL keys reject percentage opacity values.                                                                                          | packages/svg/src/smilValues.ts:33 (number)                      |     5 |     1 | medium   |
| D73 | Transform stacks include animations that never entered the clip.                                                                     | packages/svg/src/smilShapes.ts:49 (stackOf)                     |     5 |     1 | medium   |
| D74 | A painted text fallback can select a different font family from the canvas default.                                                  | packages/svg/src/serializeText.ts:55 (textXml)                  |     5 |     1 | medium   |
| D75 | Animating stroke width drops non-scaling stroke behavior.                                                                            | packages/svg/src/smilPaints.ts:47 (strokeNumberLens)            |     5 |     1 | medium   |
| D76 | A zero-scale transform cannot animate to a visible transform.                                                                        | packages/svg/src/smilTransforms.ts:79 (changeOf)                |     5 |     1 | medium   |
| D77 | Escaped brackets in attribute selectors corrupt specificity.                                                                         | packages/svg/src/specificity.ts:53 (specificity)                |     6 |     1 | low      |
| D78 | Transform animation commits overwrite edits made after binding.                                                                      | packages/svg/src/smilTransforms.ts:156 (createTransformTargets) |     6 |     1 | medium   |
| D79 | Explicit blank lines vanish when serialized pitch rounds to zero.                                                                    | packages/svg/src/tspanLines.ts:124 (startsLine)                 |     6 |     1 | low      |
| D80 | Transform parsing accepts a trailing comma.                                                                                          | packages/svg/src/transform.ts:37 (parseTransform)               |     6 |     1 | low      |
