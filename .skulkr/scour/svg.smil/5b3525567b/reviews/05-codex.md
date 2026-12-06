## Automatic viewBox crops text strokes that extend past the text box
- where: packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)
- scenario: Serialize a single text node with a tight box and a wide centered or outside stroke without an explicit viewBox. The viewBox uses only the text box and clips the stroke at the edges. It should enclose the stroke ink as it does for paths.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: bounds use the text pose instead of painted glyph bounds
- confidence: sure

## Untimed set animations produce a NaN key
- where: packages/svg/src/smil.ts:148 (passKeys)
- scenario: Use <set attributeName="opacity" to="0" begin="1s"/>. Its omitted dur resolves to Infinity and the first key is calculated as 0 × Infinity, so the clip has a NaN key instead of a discrete change at 1 second.
- evidence: read
- severity: medium
- size: function
- cause: infinite duration multiplied by normalized time
- confidence: sure

## Explicit invalid from silently becomes the base value
- where: packages/svg/src/smil.ts:108 (passValues)
- scenario: On a circle with r="10", animate r from="nonsense" to="20". Parsing from returns null and falls back to 10, so the malformed animation runs with no warning.
- evidence: read
- severity: low
- size: line
- cause: null conflated with omitted attribute
- confidence: sure

## Finite repeats can exhaust memory during import
- where: packages/svg/src/smil.ts:162 (laidOut)
- scenario: Import a 1 ms animation with repeatCount="1000000000", as can happen when an exporter uses a large finite repeat count as a forever loop. The parser tries to allocate billions of keys synchronously before it can return.
- evidence: read
- severity: high
- size: design
- cause: unbounded materialization of repeat passes
- confidence: sure

## Paced timing incorrectly honors keyTimes
- where: packages/svg/src/smil.ts:129 (passKeys)
- scenario: For calcMode="paced" values="0;10;100" keyTimes="0;0.5;1", the middle key lands halfway through the duration. Paced timing ignores keyTimes, so it should land one tenth of the way through.
- evidence: read
- severity: medium
- size: line
- cause: paced distances used only without keyTimes
- confidence: sure

## Animated zero-width rectangles can remain visible as stroked lines
- where: packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)
- scenario: Animate a stroked rectangle's width from 10 to 0. The animation lowers the zero-width rectangle as a degenerate path and keeps its stroke, whereas the static SVG lowering treats a rectangle with that width as having no visible geometry.
- evidence: read
- severity: medium
- size: function
- cause: animated geometry bypasses the static size check
- confidence: likely

## Color animation cannot introduce a stroke on an unstroked shape
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: Animate stroke with explicit red and blue values on a path with no static stroke. No stroke holder exists, so every sampled color returns the data unchanged and no stroke appears.
- evidence: read
- severity: medium
- size: function
- cause: paint lens requires a preexisting holder
- confidence: likely


## Outlining text drops its element id and animation hooks
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Serialize a text node with id="caption" using text="outline" and decorate.attrsOf for caption. The replacement group has no id, so the exported element loses its anchor and the decoration callback is never called. The group should carry the original id.
- evidence: read
- severity: medium
- size: line
- cause: outline conversion omits id
- confidence: sure

## Hidden nodes can produce duplicate display attributes
- where: packages/svg/src/serialize.ts:176 (nodeXml)
- scenario: Serialize a node with hidden=true and a decoration that sets display="none" on its id. Decoration writes display first and the hidden step adds it again, producing invalid XML.
- evidence: read
- severity: medium
- size: line
- cause: hidden attribute prepended after decoration
- confidence: sure

## Animation removal cannot restore a static transform
- where: packages/svg/src/smil.ts:204 (trackOf)
- scenario: Use transform="translate(20 0)" and an animateTransform translate from="20" to="40" dur="1s" with default fill. The parser deliberately sets the underlying transform to null, so the last translate remains after the interval instead of returning to 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: no representation of the underlying transform
- confidence: sure

## Dotted element ids can be mistaken for transform track names
- where: packages/svg/src/smilBinder.ts:129 (svgClipBinder)
- scenario: Animate opacity on a shape id="logo.transform.highlight". The target name logo.transform.highlight.opacity is parsed as a transform of logo and never reaches the fade target for the actual id.
- evidence: read
- severity: medium
- size: function
- cause: substring dispatch before validating transform suffix
- confidence: sure

## SMIL path interpolation breaks compact signed coordinates
- where: packages/svg/src/smilGeometry.ts:54 (lerpPathData)
- scenario: Interpolate d="M10-5L20-5" to d="M20+5L40+5". Both have the same command pattern and number count, but the number gaps are empty between adjacent coordinates. At halfway the formatter can emit M150L300 instead of M15 0L30 0.
- evidence: read
- severity: medium
- size: function
- cause: missing separators when formatting interpolated coordinates
- confidence: sure

## Explicit inherit is ignored for non-inheriting animation properties
- where: packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)
- scenario: Animate a child whose style is opacity:inherit under a group with opacity .5 using only to="1". The base lookup stops at the child because opacity does not inherit by default and returns 1. Explicit inherit should read the parent value.
- evidence: read
- severity: medium
- size: function
- cause: default inheritance applied to explicit inherit
- confidence: sure

## A solid stroke stays dashed after a dash animation ends
- where: packages/svg/src/smilValues.ts:40 (smilValue)
- scenario: Animate stroke-dasharray from "4 4" to "8 8" on a solid stroke with default fill="remove". The initial dasharray is "none", which the list reader rejects, so no return key is emitted and the stroke remains dashed.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/smilPaints.ts
- size: function
- cause: valid none value absent from list representation
- confidence: sure

## Imported marker definitions accumulate across document lifetimes
- where: packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)
- scenario: Open SVGs with distinct custom marker shapes and discard their drafts and scenes. Each new marker is kept in the global marker registry, and the disposer returned by registerMarker is discarded. Repeated imports retain all prior definitions.
- evidence: read
- severity: medium
- size: design
- cause: global registration has no document owner
- confidence: sure

## Quoted CSS text can be modified by stylesheet wrapper stripping
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: Apply the selector [data-label="a-->b"] to a shape with that exact attribute value. Replacing wrapper tokens everywhere rewrites the quoted value to "a b", so the intended selector does not match.
- evidence: read
- severity: low
- size: function
- cause: wrapper removal ignores quote context
- confidence: sure

## Selector specificity miscounts hex escapes in class names
- where: packages/svg/src/specificity.ts:12 (identEnd)
- scenario: A matching CSS selector `.\31 foo`, which denotes the single class `1foo`, should tie another one-class selector. Hex escape scanning stops after the first escaped character and leaves `foo` after the escape whitespace to be counted as a type selector.
- evidence: read
- severity: low
- size: function
- cause: CSS escapes consumed as two characters
- confidence: sure

## A restarted text line with inherited x is read as a baseline shift
- where: packages/svg/src/tspanLines.ts:124 (LineTracker.startsLine)
- scenario: Use <text x="10 10" y="20">A<tspan y="40">B</tspan></text>. B inherits its x position from the parent list and starts at the next baseline, but the tracker rejects the line break because the tspan itself has no x attribute.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: line detection checks attribute ownership instead of glyph position
- confidence: likely

## Splitting a trimmed path drops its id
- where: packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)
- scenario: Serialize a filled, stroked shape named "badge" with a partial stroke trim. Trimming emits one fill and one stroke in a group, but drawsAsGroup does not copy the id. A link to #badge no longer resolves and serializeSvg never calls the decoration callbacks for it.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: trim preprocessing drops node identity on the group path
- confidence: sure

## Delayed finite SMIL tracks show their first key before begin
- where: packages/svg/src/smil.ts:286 (readSmil)
- scenario: A circle starts at r="5" and has an animate from="10" to="20" begin="2s" dur="1s". The finite track has no window or earlier base key, so the sampler holds its first value of 10 from clip start instead of leaving the radius at 5 until 2 seconds.
- evidence: read
- severity: medium
- size: function
- cause: finite tracks omit the inactive interval
- confidence: sure

## Untimed or inactive end times can leave an animation active
- where: packages/svg/src/smil.ts:84 (createTimes)
- scenario: An animation with begin="2s" end="2s" dur="5s" proceeds through 7 seconds because the end must be strictly greater than begin to constrain it. An end at the begin time should give zero active duration.
- evidence: read
- severity: low
- size: function
- cause: equal endpoints bypass duration constraint
- confidence: sure

## An external animation href can animate its local parent
- where: packages/svg/src/smil.ts:263 (readSmil)
- scenario: Put animate href="other.svg#shape" inside a local rectangle. Any non-fragment href falls back to the parent, so the local rectangle moves even though the animation names a different resource. The importer should skip the unresolved external target.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts
- size: line
- cause: explicit nonlocal href falls back as though omitted
- confidence: sure

## A to-only transform is discarded even when its static transform has the same type
- where: packages/svg/src/smil.ts:204 (trackOf)
- scenario: Use a rectangle with transform="translate(20 0)" and animateTransform type="translate" to="40 0" dur="1s". The parser supplies null as the underlying value and passValues rejects the animation instead of interpolating the translation.
- evidence: read
- severity: medium
- size: function
- cause: transform animations never read an underlying value
- confidence: sure

## A zero starting fill opacity discards the color's separate alpha
- where: packages/svg/src/smilFades.ts:87 (createFadeTargets)
- scenario: Animate fill-opacity from 0 to 1 on a rectangle whose fill is rgba(255,0,0,.25). Import has already multiplied the two channels, and the binder assumes opaque color whenever the starting fill-opacity is zero. At the end the rectangle is fully opaque instead of staying at .25.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts, packages/svg/src/draftFades.ts
- size: design
- cause: independent color alpha is lost before fade reconstruction
- confidence: sure

## A seated head moves a bounds-relative stroke gradient onto the shortened shaft
- where: packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)
- scenario: Serialize a line with a seated arrow and a stroke gradient whose units are bounds. The gradient is emitted against the trimmed shaft bounds, moving the color stops relative to the authored path. The untrimmed bounds should determine the gradient coordinates.
- evidence: read
- severity: medium
- size: function
- cause: paint coordinates survive geometry replacement unresolved
- confidence: sure


## Hard line breaks at the end of text disappear on reopen
- where: packages/svg/src/tspanLines.ts:189 (joinLines)
- scenario: Serialize a text node containing "Notes\n\n". The writer encodes its trailing breaks on an empty tspan, but when the reader joins lines it only emits pending breaks before another run. The reopened text loses its two trailing newlines.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: pending break count discarded at end of runs
- confidence: sure

## A display animation cannot reveal a statically hidden leaf during playback
- where: packages/svg/src/smilDisplay.ts:25 (createDisplayTarget)
- scenario: Draft a node with hidden=true and bind a display track that shows it at 1. The show callback clears only its zero-alpha ply, leaving the committed hidden flag in force, so the leaf remains hidden until a committed write actually changes the flag.
- evidence: read
- severity: medium
- size: design
- cause: temporary visibility only implements hiding
- confidence: sure

## A fractional repeat freezes a path at the previous key instead of its interpolated shape
- where: packages/svg/src/smil.ts:224 (trackOf)
- scenario: Animate d linearly from M0 0 L10 0 to M0 0 L30 0 with repeatCount="0.5" and fill="freeze". The partial-pass path is treated as stepping at the cut, so its final endpoint is 10 rather than the interpolated endpoint at 20.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: cutoff sampler omits the track path interpolator
- confidence: sure

## A truncated discrete pass can throw before its first key
- where: packages/svg/src/smil.ts:169 (laidOut)
- scenario: Use a discrete animation with keyTimes="0.5;0.9" and repeatCount="0.25". The validator accepts these times but the truncated pass has no key at or before the cut, so find returns undefined and the importer dereferences its value.
- evidence: read
- severity: medium
- size: function
- cause: partial-pass sampling assumes an eligible key
- confidence: sure

## Percentage opacity values are rejected in SMIL keys
- where: packages/svg/src/smilValues.ts:33 (number)
- scenario: Animate opacity with values="0%;100%" on a shape. SVG accepts percentage opacity, but the numeric SMIL reader treats both endpoints as unreadable and drops the animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts
- size: function
- cause: generic numeric parser ignores opacity percentage syntax
- confidence: sure

## Transform stacks include animations that never entered the clip
- where: packages/svg/src/smilShapes.ts:49 (stackOf)
- scenario: Give one rect a valid additive animateTransform translate and a later non-additive translate with only begin="click". The second is omitted from the clip because the event clock is unsupported, but its stack entry replaces the accepted entry for translate. Playback incorrectly replaces the rect’s static transform.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts
- size: function
- cause: binder stack built from raw DOM rather than accepted tracks
- confidence: sure

## Stylesheet parsing mishandles escaped separators in selectors
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: Use a class named x;y with the CSS selector `.x\;y`. The prelude scan treats the escaped semicolon as the end of a statement and starts a new prelude at y. The intended rule never matches its class.
- evidence: read
- severity: low
- size: function
- cause: prelude scan ignores CSS escapes
- confidence: sure

## A painted text fallback can select a different font family from the canvas default
- where: packages/svg/src/serializeText.ts:55 (textXml)
- scenario: Export live text with no fontFamily, as for a newly constructed text node with the kit’s sans-serif default. SVG receives no font-family and can render in its default serif face, even when the intended sans-serif is available. The effective default family should be stated.
- evidence: read
- severity: medium
- size: line
- cause: serializer uses only explicit font family
- confidence: sure

## Animating stroke width drops non-scaling stroke behavior
- where: packages/svg/src/smilPaints.ts:47 (strokeNumberLens)
- scenario: Animate stroke-width on a path with vector-effect="non-scaling-stroke". Import stores the static width as { px }, but the lens divides the object by scale when reading and writes a plain world-unit number. The sampled stroke can change size with viewport zoom.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: function
- cause: stroke lens assumes width is always a world-unit number
- confidence: sure

## Outlined gradient strokes use the ribbon’s bounding box
- where: packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)
- scenario: Serialize an outer-aligned stroke carrying a bounds-relative gradient on a rectangle. The gradient reference is applied as a fill to the generated ribbon, whose bounding box extends outside the original rectangle, so the gradient stops move. The paint should be resolved against the original path before outlining.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: object-bounding-box paint attached to generated outline
- confidence: sure

## Viewport fit leaves frame shadow and edge at their original size
- where: packages/svg/src/unpackFiles.ts:37 (scaleDraftData)
- scenario: Drop a saved text-frame SVG ten times wider than the viewport. Fit scaling reduces its box, padding, and glyphs, but its restored edge width and shadow offsets and blur remain in the source units. They should scale with the frame.
- evidence: read
- severity: medium
- size: function
- cause: fit scaling omits restored frame metrics
- confidence: sure

## A zero-scale transform cannot animate to a visible one
- where: packages/svg/src/smilTransforms.ts:79 (changeOf)
- scenario: Animate scale from 0 to 1 on a rect with transform="scale(0)". Parsing bakes the singular static matrix into the path, and the transform binder needs its inverse to move the leaf. No sample can produce a visible rectangle, although the replacing transform is nonsingular over most of the animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/smilShapes.ts
- size: design
- cause: transform animation requires inversion of baked static transform
- confidence: sure

## Compacted shape numbers are accepted statically but rejected in SMIL
- where: packages/svg/src/smilValues.ts:83 (transformValue)
- scenario: Use animateTransform type="translate" values="0 0;10-5". The static SVG transform reader accepts translate(10-5) as 10 and −5, but the SMIL transform reader splits solely at commas and whitespace and rejects the second key.
- evidence: read
- severity: low
- fix: packages/svg/src/transform.ts
- size: function
- cause: animation values use a different number-list parser
- confidence: likely

## Files read

packages/svg/src/sceneMetaEffect.ts
packages/svg/src/sceneMetaNode.ts
packages/svg/src/sceneMetaPages.ts
packages/svg/src/sceneSvgWalk.ts
packages/svg/src/seatedHeads.ts
packages/svg/src/serialize.ts
packages/svg/src/serializeBounds.ts
packages/svg/src/serializeOptions.ts
packages/svg/src/serializeText.ts
packages/svg/src/shapes.ts
packages/svg/src/smil.ts
packages/svg/src/smilBinder.ts
packages/svg/src/smilDisplay.ts
packages/svg/src/smilFades.ts
packages/svg/src/smilGeometry.ts
packages/svg/src/smilPaints.ts
packages/svg/src/smilReach.ts
packages/svg/src/smilShapes.ts
packages/svg/src/smilTime.ts
packages/svg/src/smilTransforms.ts
packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts
packages/svg/src/supports.ts
packages/svg/src/testing/documentScene.ts
packages/svg/src/testing/roundTrip.ts
packages/svg/src/textAnchor.ts
packages/svg/src/textLang.ts
packages/svg/src/textModes.ts
packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts
packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/use.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts

<!-- done: 38 findings, files read: 46 -->
