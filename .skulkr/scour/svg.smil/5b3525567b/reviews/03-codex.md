## A stroke-only trim exports with the original untrimmed framing
- where: packages/svg/src/serialize.ts:61 (serializeSvg)
- scenario: A 1000-unit unfilled line trimmed to its final 10 units is written as that short segment, but the automatic viewBox still spans the full 1000 units because it measures the supplied tree. The trimmed ink should fill the same framing as an equivalent short line exported directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds measured before trim lowering
- confidence: sure

## An indefinite simple duration produces broken SMIL keys
- where: packages/svg/src/smil.ts:148 (passKeys)
- scenario: A `<set attributeName="opacity" to="0" begin="1s"/>` has no dur. The importer multiplies its first normalized key time by Infinity, producing NaN, and then lays out an infinite loop with no usable initial key. The set should take effect at one second and stay in effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indefinite duration treated as a finite pass
- confidence: sure

## Large finite SMIL repeat counts expand without a bound
- where: packages/svg/src/smil.ts:162 (laidOut)
- scenario: A 1ms animation with repeatCount="1000000000" makes import synchronously allocate billions of key entries. A long finite repeat should be represented compactly or rejected with a warning.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: eager repeat expansion
- confidence: sure

## Malformed SMIL from values silently use the underlying value
- where: packages/svg/src/smil.ts:108 (passValues)
- scenario: An opacity animation with from="bad" and to="1" on an element with opacity="0.5" imports a transition from 0.5. The unreadable explicit from value should trigger the malformed-value warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback discards parse failure
- confidence: sure

## Path morphs step when their coordinate separators differ
- where: packages/svg/src/smilGeometry.ts:53 (lerpPathData)
- scenario: Morphing from "M0,0 L20,20" to "M0 0 L40 40" switches paths at halfway. Both paths have the same command sequence and should interpolate to a line ending at (30,30).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw separator comparison
- confidence: sure

## Path morphs merge coordinates when an adjacent negative value becomes positive
- where: packages/svg/src/smilGeometry.ts:54 (lerpPathData)
- scenario: Morphing from "M10-20L30-40" to "M10+20L30+40" reaches strings such as "M1010L3020" after the signs cross zero. The output should still have two coordinates per command.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interpolated numbers reuse empty separators
- confidence: sure

## Animating stroke color cannot make an unpainted stroke visible
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: A rectangle with the default absent stroke has animate attributeName="stroke" values="red;blue". A draft with no stroke holder never gets a stroke because the lens returns the data unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color lens requires a preexisting paint holder
- confidence: sure

## Outlining text drops the original SVG node ID
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: A text node named "label" is serialized in outline mode after its font loads. The output group has no ID, so the caller's decoration for "label" is skipped and links to #label stop resolving.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: node identity omitted during lowering
- confidence: sure

## SMIL display keys never hide the element when their value is none
- where: packages/svg/src/smilDisplay.ts:21 (createDisplayTarget)
- scenario: A rectangle has <set attributeName="display" to="none" dur="1s"/>. Its track sends the literal string "none" into a target that only tests value < 0.5. The comparison is false, so the rectangle remains visible throughout the set.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/underlyingValue.ts
- size: function
- cause: sampled SVG keywords and numeric target use different representations
- confidence: sure

## A SMIL animation can remain active past its explicit end at its begin time
- where: packages/svg/src/smil.ts:84 (intervalOf)
- scenario: An animation with begin="1s" end="1s" dur="3s" is imported as a three-second active interval. The interval should have zero active duration because its specified end coincides with its begin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active-duration limit excludes equal endpoints
- confidence: sure

## SMIL by-only transforms yield no track
- where: packages/svg/src/smil.ts:206 (trackOf)
- scenario: An animateTransform with type="translate", by="10 0" and dur="1s" should translate by ten units relative to the underlying transform. The null base falls into passValues' unreadable-from branch, so the animation is discarded.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts
- size: function
- cause: relative transform requires a nonexistent explicit start
- confidence: sure

## SMIL source order is lost across animation element types
- where: packages/svg/src/smil.ts:251 (readSmil)
- scenario: A set of opacity precedes an animate of opacity on the same target, both starting at the same time. The importer always puts animate tracks before set tracks regardless of document order, losing the priority of the later animation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: animation elements collected in tag buckets
- confidence: likely

## SMIL samples can draw shapes with a negative radius
- where: packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)
- scenario: A circle animates from r="10" to r="-10". The binder passes -10 to the ellipse builder, making a visible radius-10 shape again. A nonpositive radius should disable the shape, as on static import.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: animated lowering skips the static size guard
- confidence: sure

## SVG opacity animations read the initial value for explicit inherit
- where: packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)
- scenario: A rect with opacity="inherit" under a group with opacity="0.4" animates only to="0.8". Explicit inherit should start the rect's own opacity at 0.4. The lookup stops after the rect because opacity does not inherit by default, so its track starts at 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit inheritance treated as default inheritance
- confidence: sure

## Stylesheet parsing rewrites delimiter-like text inside strings
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: A rule uses [id="a<!--b"] to select an element whose XML ID attribute contains the escaped less-than character. The global cleanup rewrites the selector string before parsing, and the rule no longer selects that element.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global delimiter stripping ignores token boundaries
- confidence: sure

## Live SVG warming misses the face used to place text on its first baseline
- where: packages/svg/src/warm.ts:31 (svgNeeds)
- scenario: A live text node names a lazily loaded font and has no runs, shrink-to-fit, or textLayout callback. warmSvg omits the font. serializeSvg then asks halfLeadingFor for its metrics and omits the baseline adjustment when the face is cold, so the same text moves after an unrelated operation loads the font.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency collection omits live baseline metrics
- confidence: sure

## Region SVG exports discard paint inherited from page frames
- where: packages/svg/src/sceneSvgWalk.ts:135 (sceneSvgNodes)
- scenario: A region export starts at content beneath a page whose fill supplies a child marked inherit. The adapter hands world poses to svgNodesFromKit but omits parent IDs. The lower walk cannot recover the skipped ancestors' fill and the child loses it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: adapted nodes omit ancestry
- confidence: sure

## Reading the page background ignores opacity on the marked path
- where: packages/svg/src/sceneMetaPages.ts:64 (svgDocumentBackground)
- scenario: A document's background path has opaque red fill and opacity="0.25", such as after editing its layer opacity in an SVG editor. Reopen reads opaque red, because only fill opacity is folded into the document color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: element opacity omitted
- confidence: sure

## Automatic viewBox can crop a non-scaling stroke after a group shrinks it
- where: packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)
- scenario: A path with a 10-pixel non-scaling stroke is inside a group with scale(0.1), and output width equals the resulting viewBox width. The bounds walk scales the stroke expansion by 0.1 along with the path. The emitted stroke still extends five pixels on each side, leaving ink outside the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen stroke expansion computed before group transform
- confidence: sure

## A truncated SMIL path morph freezes at the preceding key
- where: packages/svg/src/smil.ts:224 (trackOf)
- scenario: A path morphs between two line lengths over 2s with end="1s" and fill="freeze". As paths are always passed to laidOut as non-interpolating, the generated terminal key holds the initial path. The frozen line should have the halfway length.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: partial-pass sampling omits path interpolation
- confidence: sure

## A truncated discrete animation can throw if the first key is after its end
- where: packages/svg/src/smil.ts:169 (laidOut)
- scenario: A discrete display animation specifies dur="1s", end="0.1s", values="inline;none" and keyTimes="0.2;0.5". The time validation lets these keys through, then the partial-pass lookup finds no key and dereferences undefined. Import should reject the invalid keyTimes with a warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first key not validated before partial sampling
- confidence: sure

## SMIL opacity animation of an inherited fill derives its static factor from the wrong node
- where: packages/svg/src/smilShapes.ts:86 (animatedFromOf)
- scenario: A group sets fill-opacity="0.5" and a child animates its inherited fill-opacity from 0.5 to 1. The animation uses 0.5 as its base, but animatedFromOf records 1 from the child's undeclared opacity. The fade lens therefore retains the inherited 0.5 in the supposedly unfaded paint, and the terminal value paints only at half strength.
- evidence: read
- severity: medium
- fix: packages/svg/src/underlyingValue.ts
- size: function
- cause: own value used where computed value is required
- confidence: sure

## Additive by-only SMIL animations apply the base twice
- where: packages/svg/src/smil.ts:218 (trackOf)
- scenario: A rectangle at x="20" has an animate of x with by="10" and additive="sum". The pass starts as [20,30] and the importer adds 20 again, moving it from 40 to 50. The intended endpoints are 20 and 30.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: by-only values mixed with their underlying value twice
- confidence: sure

## Non-finite SMIL numbers are accepted as animation samples
- where: packages/svg/src/smilValues.ts:32 (number)
- scenario: A values list for circle radius contains "10;1e999". The regex accepts the second item and Number returns Infinity, which flows through to path generation. The animation should be rejected as containing an unreadable radius.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric syntax checked without testing finiteness
- confidence: sure

## A decorated stylesheet containing a CDATA terminator makes the SVG malformed
- where: packages/svg/src/serialize.ts:95 (serializeSvg)
- scenario: The supplied style includes a quoted selector attribute value containing "]]>". The serializer escapes ampersands and less-than signs, but writes the forbidden sequence directly in XML character data, making the whole SVG fail to parse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete XML text escaping
- confidence: sure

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

<!-- done: 25 findings, files read: 46 -->
