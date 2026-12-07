# svg.smil: saturation

Repeated blind reviews of the area `svg.smil` (46 files, 5052 lines) at the frozen commit
`5b3525567b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report svg.smil` rewrites this file from the ledger.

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
| all sources | Chao2     |         6 |       80 |        6.0 |   40.1 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                               | where                                                           | first | codex | severity |
|------|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1   | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215    |     1 |     1 | –        |
| D2   | The automatic viewBox crops live text that overflows its box.                                                                        | packages/svg/src/serializeBounds.ts:24 (svgBoundsOf)            |     2 |     1 | medium   |
| D3   | A text run inherits the dash offset of the stroke it replaces.                                                                       | packages/svg/src/serializeText.ts:224 (strokeResets)            |     2 |     1 | medium   |
| D4   | An animation whose end equals its begin plays for its full duration.                                                                 | packages/svg/src/smil.ts:84 (createTimes)                       |     2 |     4 | medium   |
| D5   | A finite SMIL animation can be silently retargeted to its parent.                                                                    | packages/svg/src/smil.ts:263 (readSmil)                         |     2 |     4 | medium   |
| D6   | Mixed SMIL animation tags are evaluated out of document order.                                                                       | packages/svg/src/smil.ts:251 (readSmil)                         |     2 |     2 | medium   |
| D7   | SMIL display values fail to hide a visible node.                                                                                     | packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)        |     2 |     4 | medium   |
| D8   | A display animation that temporarily shows an initially hidden element leaves it hidden.                                             | packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)        |     2 |     3 | medium   |
| D9   | A color animation cannot paint an initially unfilled shape.                                                                          | packages/svg/src/smilPaints.ts:32 (colorLens)                   |     2 |     5 | medium   |
| D10  | Path interpolation corrupts compact coordinates.                                                                                     | packages/svg/src/smilGeometry.ts:54 (lerpPathData)              |     2 |     5 | medium   |
| D11  | Path interpolation steps between equivalent command lists with different spacing.                                                    | packages/svg/src/smilGeometry.ts:53 (lerpPathData)              |     2 |     3 | medium   |
| D12  | Sampling an empty path leaves the preceding geometry visible.                                                                        | packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)     |     2 |     2 | medium   |
| D13  | CSS specificity counts part of a hex-escaped class as a type selector.                                                               | packages/svg/src/specificity.ts:10 (identEnd)                   |     2 |     3 | low      |
| D14  | Committing a transform after its node is deleted throws.                                                                             | packages/svg/src/smilTransforms.ts:156 (createTransformTargets) |     2 |     1 | medium   |
| D15  | An indefinite set animation drops its value at the start.                                                                            | packages/svg/src/smil.ts:148 (passKeys)                         |     2 |     5 | medium   |
| D16  | A translation animation specified only with by is dropped.                                                                           | packages/svg/src/smil.ts:204 (trackOf)                          |     2 |     2 | medium   |
| D17  | An animation with the default remove behavior fails to restore the authored transform.                                               | packages/svg/src/smil.ts:226 (trackOf)                          |     2 |     3 | medium   |
| D18  | A path morph truncated mid-pass freezes at the previous key.                                                                         | packages/svg/src/smil.ts:224 (trackOf)                          |     2 |     5 | medium   |
| D19  | An invalid from value is silently replaced by the underlying value.                                                                  | packages/svg/src/smil.ts:108 (passValues)                       |     2 |     5 | low      |
| D20  | Geometry interpolation discards an animated path's even-odd fill rule.                                                               | packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)     |     2 |     2 | medium   |
| D21  | The committed points target misreads compact SVG point lists.                                                                        | packages/svg/src/smilGeometry.ts:102 (createGeometryTargets)    |     2 |     2 | low      |
| D22  | An opacity fade can overwrite edits to a text node's runs.                                                                           | packages/svg/src/smilFades.ts:47 (faded)                        |     2 |     1 | medium   |
| D23  | Outlining text removes its exported ID and animation decoration.                                                                     | packages/svg/src/textOutlines.ts:29 (svgTextOutlines)           |     2 |     5 | medium   |
| D24  | A trimmed stroke loses its ID when split from the fill.                                                                              | packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)            |     2 |     3 | medium   |
| D25  | Exporting a selection drops the selected node's inherited paint.                                                                     | packages/svg/src/sceneSvgWalk.ts:137 (sceneSvgNodes)            |     2 |     3 | medium   |
| D26  | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                             | packages/svg/src/stylesheet.ts:127 (parseRuleList)              |     2 |     3 | low      |
| D27  | Dropping an SVG silently removes saved node locks.                                                                                   | packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)            |     2 |     1 | medium   |
| D28  | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)             |     2 |     3 | medium   |
| D29  | Adding a display decoration to a hidden node produces invalid XML.                                                                   | packages/svg/src/serialize.ts:176 (nodeXml)                     |     2 |     4 | medium   |
| D30  | Unsupported path-effect metadata can erase valid fallback artwork.                                                                   | packages/svg/src/sceneMetaEffect.ts:32 (effectOf)               |     2 |     1 | low      |
| D31  | An effect that uses another live effect as its source reopens flattened.                                                             | packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)            |     2 |     2 | medium   |
| D32  | Animation base lengths are read in different units from the static shape.                                                            | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)      |     2 |     1 | medium   |
| D33  | Finite animation repeats expand without a key budget.                                                                                | packages/svg/src/smil.ts:162 (laidOut)                          |     2 |     5 | high     |
| D34  | Same-type transform animations share the last animation's additive mode.                                                             | packages/svg/src/smilShapes.ts:55 (stackOf)                     |     2 |     2 | medium   |
| D35  | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                                | packages/svg/src/stylesheet.ts:169 (parseRuleList)              |     2 |     1 | low      |
| D36  | A stroke-only trim exports with the original untrimmed framing.                                                                      | packages/svg/src/serialize.ts:61 (serializeSvg)                 |     3 |     1 | medium   |
| D37  | SMIL samples can draw shapes with a negative radius.                                                                                 | packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)     |     3 |     1 | medium   |
| D38  | SVG opacity animations use the initial value when opacity explicitly specifies inherit.                                              | packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)      |     3 |     4 | medium   |
| D39  | Stylesheet parsing rewrites delimiter-like text inside strings.                                                                      | packages/svg/src/stylesheet.ts:92 (parseStylesheet)             |     3 |     3 | low      |
| D40  | Live SVG warming misses the font face used to place text on its first baseline.                                                      | packages/svg/src/warm.ts:31 (svgNeeds)                          |     3 |     3 | medium   |
| D41  | Reading the page background ignores opacity on the marked path.                                                                      | packages/svg/src/sceneMetaPages.ts:64 (svgDocumentBackground)   |     3 |     2 | low      |
| D42  | The automatic viewBox can crop a non-scaling stroke when a group scales its geometry down.                                           | packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)            |     3 |     1 | medium   |
| D43  | A truncated discrete animation can throw when its first key falls after its end.                                                     | packages/svg/src/smil.ts:169 (laidOut)                          |     3 |     4 | medium   |
| D44  | A SMIL opacity animation of an inherited fill derives its static factor from the wrong node.                                         | packages/svg/src/smilShapes.ts:86 (animatedFromOf)              |     3 |     2 | medium   |
| D45  | Additive by-only SMIL animations apply the base value twice.                                                                         | packages/svg/src/smil.ts:218 (trackOf)                          |     3 |     3 | medium   |
| D46  | SMIL accepts non-finite numbers as animation samples.                                                                                | packages/svg/src/smilValues.ts:32 (number)                      |     3 |     1 | low      |
| D47  | A decorated stylesheet containing a CDATA terminator makes the serialized SVG malformed.                                             | packages/svg/src/serialize.ts:95 (serializeSvg)                 |     3 |     2 | low      |
| D48  | The automatic viewBox ignores clipping imposed by ancestors.                                                                         | packages/svg/src/serializeBounds.ts:20 (svgBoundsOf)            |     4 |     2 | medium   |
| D49  | The automatic viewBox can crop text converted to outlines.                                                                           | packages/svg/src/serialize.ts:61 (serializeSvg)                 |     4 |     1 | medium   |
| D50  | Imported marker registrations survive disposal of their scenes.                                                                      | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     4 |     2 | medium   |
| D51  | Paced SMIL animations incorrectly honor keyTimes.                                                                                    | packages/svg/src/smil.ts:130 (passKeys)                         |     4 |     3 | medium   |
| D52  | A hidden symbol instance is discarded even when hidden content is kept.                                                              | packages/svg/src/use.ts:56 (parseUse)                           |     4 |     1 | low      |
| D53  | Decoration can rename the element ID that associates SVG content with its animations.                                                | packages/svg/src/serialize.ts:166 (nodeXml)                     |     4 |     1 | medium   |
| D54  | Seating arrowheads shifts the coordinates of the shaft's bounds-relative paint.                                                      | packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)            |     4 |     3 | medium   |
| D55  | Animating a group's fill opacity incorrectly fades descendant images.                                                                | packages/svg/src/smilFades.ts:53 (faded)                        |     4 |     1 | medium   |
| D56  | Animating a group's stroke width skips translucent children that inherit it.                                                         | packages/svg/src/smilBinder.ts:142 (own)                        |     4 |     1 | medium   |
| D57  | SMIL rejects compact transform values that static SVG accepts.                                                                       | packages/svg/src/smilValues.ts:83 (transformValue)              |     4 |     2 | low      |
| D58  | Region export renders a derived mark's stored path when its derivation is missing.                                                   | packages/svg/src/sceneSvgWalk.ts:170 (sceneSvgNodes)            |     4 |     1 | medium   |
| D59  | The automatic viewBox crops visible text stroke extending beyond the text box.                                                       | packages/svg/src/serializeBounds.ts:31 (svgBoundsOf)            |     4 |     3 | medium   |
| D60  | Initial blank lines lose the font's half-leading in live SVG text.                                                                   | packages/svg/src/tspanLines.ts:47 (linesXml)                    |     4 |     1 | low      |
| D61  | Sampling a non-numeric SMIL track between discrete keys can throw.                                                                   | packages/svg/src/smil.ts:228 (trackOf)                          |     4 |     1 | medium   |
| D62  | A malformed points list draws coordinates beyond the first error.                                                                    | packages/svg/src/shapes.ts:103 (parsePoints)                    |     4 |     1 | low      |
| D63  | Converting a stroke to an outline shifts its bounds-relative gradient stops.                                                         | packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)     |     4 |     2 | medium   |
| D64  | Animated zero-width rectangles can remain visible as stroked lines.                                                                  | packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)     |     5 |     1 | medium   |
| D65  | Dotted element IDs can be mistaken for transform track names.                                                                        | packages/svg/src/smilBinder.ts:129 (svgClipBinder)              |     5 |     1 | medium   |
| D66  | A solid stroke stays dashed after its dash animation ends.                                                                           | packages/svg/src/smilValues.ts:40 (smilValue)                   |     5 |     1 | medium   |
| D67  | A restarted text line with inherited x is read as a baseline shift.                                                                  | packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)     |     5 |     1 | medium   |
| D68  | Delayed finite SMIL tracks show their first key before begin.                                                                        | packages/svg/src/smil.ts:286 (readSmil)                         |     5 |     1 | medium   |
| D69  | A to-only transform animation is discarded even when its static transform has the same type.                                         | packages/svg/src/smil.ts:204 (trackOf)                          |     5 |     2 | medium   |
| D70  | A zero starting fill opacity discards the color's separate alpha.                                                                    | packages/svg/src/smilFades.ts:87 (createFadeTargets)            |     5 |     1 | medium   |
| D71  | Trailing hard line breaks disappear when text is reopened.                                                                           | packages/svg/src/tspanLines.ts:189 (joinLines)                  |     5 |     1 | medium   |
| D72  | SMIL keys reject percentage opacity values.                                                                                          | packages/svg/src/smilValues.ts:33 (number)                      |     5 |     1 | medium   |
| D73  | Transform stacks include animations that never entered the clip.                                                                     | packages/svg/src/smilShapes.ts:49 (stackOf)                     |     5 |     1 | medium   |
| D74  | A painted text fallback can select a different font family from the canvas default.                                                  | packages/svg/src/serializeText.ts:55 (textXml)                  |     5 |     1 | medium   |
| D75  | Animating stroke width drops non-scaling stroke behavior.                                                                            | packages/svg/src/smilPaints.ts:47 (strokeNumberLens)            |     5 |     1 | medium   |
| D76  | A zero-scale transform cannot animate to a visible transform.                                                                        | packages/svg/src/smilTransforms.ts:79 (changeOf)                |     5 |     1 | medium   |
| D77  | Escaped brackets in attribute selectors corrupt specificity.                                                                         | packages/svg/src/specificity.ts:53 (specificity)                |     6 |     1 | low      |
| D78  | Transform animation commits overwrite edits made after binding.                                                                      | packages/svg/src/smilTransforms.ts:156 (createTransformTargets) |     6 |     1 | medium   |
| D79  | Explicit blank lines vanish when serialized pitch rounds to zero.                                                                    | packages/svg/src/tspanLines.ts:124 (startsLine)                 |     6 |     1 | low      |
| D80  | Transform parsing accepts a trailing comma.                                                                                          | packages/svg/src/transform.ts:37 (parseTransform)               |     6 |     1 | low      |
| D81  | Clip reader skips display/visibility checks, so a hidden clip shape still clips imported content                                     | packages/svg/src/readClips.ts:49                                |     – |     0 | medium   |
| D82  | Namespace aliases make private gradient definitions disappear                                                                        | packages/svg/src/readGradients.ts:43 (collectGradients)         |     – |     0 | medium   |
| D83  | A long gradient template chain can throw out of parseSvg                                                                             | packages/svg/src/readGradients.ts:89 (inheritedAttr)            |     – |     0 | low      |
| D84  | Supports check rejects currentColor on stops that the gradient importer resolves                                                     | packages/svg/src/properties.ts:101 (readSolidColor)             |     – |     0 | medium   |
| D85  | An absolute baseline shift under zero-size text divides by zero                                                                      | packages/svg/src/properties.ts:262 (shiftInEms)                 |     – |     0 | medium   |
| D86  | Percentage coordinates of userSpaceOnUse gradients resolve against the definition's viewport instead of the referencing element's    | packages/svg/src/readGradients.ts:163 (coord)                   |     – |     0 | medium   |
| D87  | Supports check accepts baseline alignment values that the text importer discards                                                     | packages/svg/src/properties.ts:322 (PROPERTIES)                 |     – |     0 | medium   |
| D88  | A nested tspan cannot reset an enclosing baseline shift back to baseline                                                             | packages/svg/src/properties.ts:252 (readBaselineShift)          |     – |     0 | medium   |
| D89  | A centered affine transform that is not a pure rotation can be treated as a rotation, so the node is placed wrongly                  | packages/svg/src/placeBox.ts:112 (placeNode)                    |     – |     0 | medium   |
| D90  | The text box shortcut drops near-uniform stretching, so glyphs lose a small non-uniform scale                                        | packages/svg/src/placeBox.ts:42 (placeBox)                      |     – |     0 | low      |
| D91  | Support queries reject CSS-wide keywords (inherit, initial, unset) that the parser applies                                           | packages/svg/src/properties.ts:171 (isDeclarationHonored)       |     – |     0 | medium   |
| D92  | An invalid font-variant shorthand overrides a valid lower-ranked small-caps declaration                                              | packages/svg/src/properties.ts:105 (PROPERTIES)                 |     – |     0 | medium   |
| D93  | A clip-path set on a clipPath element is silently ignored                                                                            | packages/svg/src/readClips.ts:45 (collectClipPaths)             |     – |     0 | medium   |
| D94  | Pretty export can remove the opening delimiter of a valid XML comment                                                                | packages/svg/src/prettyXml.ts:28 (prettyXml)                    |     – |     0 | low      |
| D95  | Cropped-image recognition accepts a structure with transforms or opacity added inside the viewport and drops them                    | packages/svg/src/readImage.ts:86 (parseCroppedImage)            |     – |     0 | medium   |
| D96  | Cropped-image recognition drops a clip-path on the wrapping group                                                                    | packages/svg/src/readImage.ts:90 (parseCroppedImage)            |     – |     0 | medium   |
| D97  | An image with an implicit (default) preserveAspectRatio loses its proportions without a warning                                      | packages/svg/src/readImage.ts:26 (parseImageElement)            |     – |     0 | medium   |
| D98  | objectBoundingBox gradient coordinates accept the numeric prefix of an invalid value instead of rejecting it                         | packages/svg/src/readGradients.ts:137 (num)                     |     – |     0 | low      |
| D99  | Support queries reject vector-effect inheritance that the stroke reader implements                                                   | packages/svg/src/properties.ts:170 (isDeclarationHonored)       |     – |     0 | medium   |
| D100 | A clip-path set explicitly to inherit is dropped instead of taking the parent's clip reference                                       | packages/svg/src/readClips.ts:92 (clipFor)                      |     – |     0 | medium   |
| D101 | Hidden content inside an exported crop wrapper becomes visible after import because crop recognition ignores its visibility/display  | packages/svg/src/readImage.ts:83 (parseCroppedImage)            |     – |     0 | medium   |
| D102 | Pretty serialization adds whitespace character data inside elements under xml:space="preserve"                                       | packages/svg/src/prettyXml.ts:50 (prettyXml)                    |     – |     0 | low      |
| D103 | Pretty export corrupts valid XML that the decoration hook supplies                                                                   | packages/svg/src/prettyXml.ts:2 (prettyXml)                     |     – |     0 | medium   |
| D104 | An invalid text-decoration declaration overrides and erases a valid lower-ranked underline                                           | packages/svg/src/properties.ts:102 (PROPERTIES)                 |     – |     0 | medium   |
| D105 | A gradient template href with whitespace around its fragment URL is not resolved, so inherited stops are lost                        | packages/svg/src/readGradients.ts:84 (hrefTarget)               |     – |     0 | low      |
| D106 | Inherited gradient stops resolve currentColor against the template gradient instead of the derived gradient                          | packages/svg/src/readGradients.ts:111 (inheritedStops)          |     – |     0 | medium   |
| D107 | Prefixed SVG marker definitions cannot be resolved.                                                                                  | packages/svg/src/readMarkers.ts:55 (ingestMarkers)              |     – |     0 | low      |
| D108 | Percentage marker references are used as raw coordinates.                                                                            | packages/svg/src/readMarkers.ts:154 (markerRef)                 |     – |     0 | medium   |
| D109 | Zero-sized marker viewports still produce drawable markers.                                                                          | packages/svg/src/readMarkers.ts:237 (markerEntryFrom)           |     – |     0 | medium   |
| D110 | Marker child transforms scale geometry but leave outline width unchanged.                                                            | packages/svg/src/readMarkers.ts:292 (markerEntryFrom)           |     – |     0 | medium   |
| D111 | Explicit positive marker angles fall back to zero.                                                                                   | packages/svg/src/readMarkers.ts:169 (markerOrient)              |     – |     0 | low      |
| D112 | Metadata attributes beginning with xmlns are discarded.                                                                              | packages/svg/src/readMeta.ts:62 (collectNamespacedElement)      |     – |     0 | low      |
| D113 | A first tspan's absolute x is ignored.                                                                                               | packages/svg/src/readRuns.ts:85 (readRuns)                      |     – |     0 | medium   |
| D114 | Marker opacity is discarded for a single filled part.                                                                                | packages/svg/src/readMarkers.ts:290 (markerEntryFrom)           |     – |     0 | medium   |
| D115 | Metadata collection reorders interleaved namespaced siblings.                                                                        | packages/svg/src/readMeta.ts:78 (collectNamespacedElement)      |     – |     0 | medium   |
| D116 | Mixed text and elements lose the surrounding metadata text.                                                                          | packages/svg/src/readMeta.ts:82 (collectNamespacedElement)      |     – |     0 | medium   |
| D117 | Text measures its box before defaulting SVG direction to ltr.                                                                        | packages/svg/src/readText.ts:154 (parseTextElement)             |     – |     0 | low      |
| D118 | Marker viewport dimensions ignore SVG length units.                                                                                  | packages/svg/src/readMarkers.ts:239 (markerEntryFrom)           |     – |     0 | low      |
| D119 | Marker paths ignore the SVG fill-rule.                                                                                               | packages/svg/src/readMarkers.ts:303 (markerEntryFrom)           |     – |     0 | medium   |
| D120 | Text from an undeclared metadata child is copied into its parent.                                                                    | packages/svg/src/readMeta.ts:83 (collectNamespacedElement)      |     – |     0 | low      |
| D121 | Fontless text width estimation ignores styled run sizes.                                                                             | packages/svg/src/readText.ts:46 (laidOutWidth)                  |     – |     0 | medium   |
| D122 | SVG text is measured before the declared tab size takes effect.                                                                      | packages/svg/src/readText.ts:188 (parseTextElement)             |     – |     0 | low      |
| D123 | Context-stroke marker paint ignores its own paint opacity.                                                                           | packages/svg/src/readMarkers.ts:187 (markerPaint)               |     – |     0 | medium   |
| D124 | Whitespace-only metadata text disappears during round-trip.                                                                          | packages/svg/src/readMeta.ts:83 (collectNamespacedElement)      |     – |     0 | low      |
| D125 | Deeply nested metadata can exhaust the call stack during SVG import.                                                                 | packages/svg/src/readMeta.ts:80 (collectNamespacedElement)      |     – |     0 | low      |
