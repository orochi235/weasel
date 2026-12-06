## Hiding an outlined path can emit duplicate display attributes
- where: packages/svg/src/serialize.ts:176 (nodeXml)
- scenario: Serialize a hidden off-edge-stroked path inside a hidden group → the child adds display to its outline and the parent adds it again to that same outline, making the XML invalid.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unscoped rewrite of descendant XML
- confidence: sure

## Fallback bounds ignore text stroke width
- where: packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)
- scenario: Serialize an image-sized text box with glyphs at its edge and a thick stroke, without an explicit viewBox → text uses only the box bounds and the root clips the stroke.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: stroke bounds limited to paths
- confidence: likely

## An indefinite set produces no usable start key
- where: packages/svg/src/smil.ts:148 (passKeys)
- scenario: Import a default-duration <set attributeName="fill" to="red"/> → the first timestamp is 0 × Infinity (NaN) and no usable key is laid out, so the fill never switches.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: infinite duration used for key multiplication
- confidence: sure

## An end exactly at begin fails to stop the animation
- where: packages/svg/src/smil.ts:84 (intervalOf)
- scenario: Import begin="1s" end="1s" dur="2s" → a full two-second track is built even though the explicit end leaves zero active duration.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: strict end comparison
- confidence: sure

## A malformed from value falls back to the underlying value
- where: packages/svg/src/smil.ts:108 (passValues)
- scenario: Animate opacity with from="oops" and to="0" → the invalid from is treated as absent and the element animates without a warning.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: null and undefined coalesced
- confidence: sure

## Paced animation honors keyTimes that SVG ignores
- where: packages/svg/src/smil.ts:130 (passKeys)
- scenario: Animate x with values="0;10;100", calcMode="paced" and keyTimes="0;0.5;1" → the middle key lands halfway through instead of one tenth through.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: keyTimes considered in paced mode
- confidence: sure

## Truncating a discrete animation can throw during import
- where: packages/svg/src/smil.ts:169 (laidOut)
- scenario: Import a discrete animation with keyTimes="0.5;1", dur="2s", repeatCount="0.25" → no key precedes the cutoff and the non-null assertion dereferences undefined.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: empty cutoff lookup
- confidence: sure

## Finite repeats allocate a key for every pass
- where: packages/svg/src/smil.ts:162 (laidOut)
- scenario: Import a blinking cursor with dur="0.5s" and repeatCount="1000000000" → the parser attempts billions of key allocations before returning.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: eager unbounded repeat expansion
- confidence: sure

## External animation references incorrectly animate the parent
- where: packages/svg/src/smil.ts:263 (readSmil)
- scenario: Put an animate with href="other.svg#item" inside a rect → its clip track moves the rect despite the explicit target naming another document.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: nonfragment href treated as absent
- confidence: sure

## Compact path numbers fuse during interpolation
- where: packages/svg/src/smilGeometry.ts:54 (lerpPathData)
- scenario: Interpolate M10-5 to M20+5 halfway → the reconstructed string is M150 rather than M15 0 because the sign that separated coordinates disappears. The same reconstruction also affects pathDataAxes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: empty numeric separators reused
- confidence: sure

## Outlined text loses its SVG id and decoration
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Serialize a warmed text node with id="caption" in outline mode and decorate that id → the replacement group has no id and the decorator is never called.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: id omitted from replacement group
- confidence: sure

## Trimmed paths lose their id when split into fill and stroke
- where: packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)
- scenario: Serialize an id-bearing filled rect with a trimmed stroke → its new group loses the id, breaking links, stylesheet selectors and decoration keyed to it.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: group replacement omits id
- confidence: sure

## Escaped brackets in attribute selectors corrupt specificity
- where: packages/svg/src/specificity.ts:53 (specificity)
- scenario: Use [data-name=a\]b] → scanning stops at the escaped bracket and counts b as a type selector, giving an attribute-only selector excess precedence.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: attribute scan ignores escapes
- confidence: sure

## Stylesheet preprocessing changes quoted selector values
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: Use a rule matching [data-label="-->"], such as a diagram edge marker → the quoted value is replaced with a space and the rule no longer matches.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: global removal of CSS wrapper tokens
- confidence: sure

## Transform animation commits overwrite edits made after binding
- where: packages/svg/src/smilTransforms.ts:156 (createTransformTargets)
- scenario: Resolve a translate target, resize its node, then commit a translation → the new pose restores the width and height captured when the target was resolved.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilReach.ts
- size: design
- cause: binding-time pose used for every commit
- confidence: sure

## Explicit blank lines vanish when serialized pitch rounds to zero
- where: packages/svg/src/tspanLines.ts:124 (startsLine)
- scenario: Round-trip text with two leading blank lines and a pitch small enough to serialize as dy="0" → data-weasel-lines="2" is ignored and the breaks disappear.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: position check precedes explicit line count
- confidence: sure

## Transform parsing accepts a trailing comma
- where: packages/svg/src/transform.ts:37 (parseTransform)
- scenario: Parse transform="scale(2)," → the function absorbs the final comma and scales the geometry even though the transform list ends with a separator and should be ignored.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: optional separator consumed by last function
- confidence: sure

## A by-only animation with additive sum counts the base twice
- where: packages/svg/src/smil.ts:215 (trackOf)
- scenario: Animate x on a rect at x="10" with by="5" and additive="sum" → passValues makes keys 10 and 15, then the additive pass makes them 20 and 25. SVG should move from 10 to 15.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: by-only values initialized to the base before addition
- confidence: sure

## A partial path morph freezes at its preceding key
- where: packages/svg/src/smil.ts:224 (trackOf)
- scenario: Animate d from M0 0 L10 0 to M0 0 L20 0 with dur="2s", repeatCount="0.5" and fill="freeze" → the truncation takes the first path, leaving the line at length 10 instead of 15.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: path interpolation excluded when cutting a pass
- confidence: sure

## animateTransform with only to is dropped
- where: packages/svg/src/smil.ts:204 (trackOf)
- scenario: Import an animateTransform type="translate" to="40 0" with no from → the transform base is always null and passValues rejects the animation, even on an initially untransformed rect.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: transform animations have no underlying value
- confidence: sure

## Repeated additive transforms of the same type lose earlier contributions
- where: packages/svg/src/smilShapes.ts:55 (stackOf)
- scenario: Give a rect two simultaneously active additive translations of 10 and 20 → the stack retains only the final translate entry, so the binder cannot compose the expected 30-unit displacement.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/smilTransforms.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: transform types used as animation identities
- confidence: sure

## Color animation cannot start a stroke on an unstroked element
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: Import a rect with no static stroke and animate stroke through red and blue → the draft has no stroke holder, and every animated color leaves it unchanged.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: color setter requires an existing paint holder
- confidence: sure

## Animating an inherited fill opacity starts from the wrong factor
- where: packages/svg/src/smilShapes.ts:86 (animatedFromOf)
- scenario: Put a rect with a fill-opacity animation inside a group whose fill-opacity is 0.5, leaving the rect's base unset → the draft paint already carries 0.5, but the binder is told its underlying factor is 1 and multiplies in the inherited opacity again during playback.
- evidence: read
- severity: medium
- fix: packages/svg/src/underlyingValue.ts
- size: function
- cause: own opacity used instead of computed opacity
- confidence: sure

## SMIL display keywords never hide an element
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Animate display from inline to none with a finite duration → SMIL emits string keys and the binder tests them with a numeric comparison. Both strings fail the threshold test, so none still shows.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/underlyingValue.ts
- size: function
- cause: string track values bound to a numeric target
- confidence: sure

## Explicit inherit on opacity falls back to 1 for SMIL
- where: packages/svg/src/underlyingValue.ts:22 (underlyingValueOf)
- scenario: Set a child's opacity="inherit" under opacity="0.4" and animate the child with to="1" → its underlying animation value is 1 because opacity is ordinarily noninheriting, so the track skips the child's explicit starting value.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: explicit inherit conflated with default inheritance
- confidence: sure

## Decorating a hidden node with display yields invalid XML
- where: packages/svg/src/serialize.ts:176 (nodeXml)
- scenario: Serialize a hidden node with decorate.attrsOf returning { display: 'none' } → decoration writes display and the hidden branch inserts a second display attribute on the same element.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: visibility attribute inserted after decoration without replacement
- confidence: sure

## The default bounds include ink outside group clips
- where: packages/svg/src/serializeBounds.ts:20 (svgBoundsOf)
- scenario: Serialize a group clipping a 500×500 image to a 50×50 window without an explicit viewBox → the default framing fits the entire image and leaves most of the output blank.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clip geometry omitted from bounds walk
- confidence: sure

## Fit-clamping leaves text-frame edge, shadow and minimum size in the old scale
- where: packages/svg/src/unpackFiles.ts:42 (scaleDraftData)
- scenario: Drop a large weasel SVG with a framed text node into a small viewport → its pose, font and padding shrink, but its frame edge width, shadow offsets and blur, and minimum dimensions still use the source scale.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: incomplete scaling of scene frame metadata
- confidence: sure

## Default live text warmup omits the font used to compute leading
- where: packages/svg/src/warm.ts:34 (svgNeeds)
- scenario: Warm plain live text in a registered lazy face using the default options, then serialize → no request is made for the node's face although textXml reads that face to place the first baseline. A cold export can omit the dy a warm export writes.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: baseline metrics omitted from font needs
- confidence: sure

## Page background restoration ignores element opacity
- where: packages/svg/src/sceneMetaPages.ts:64 (svgDocumentBackground)
- scenario: Read a background-role path with solid red fill and opacity="0.5" → the recovered document background is opaque red even though the SVG draws it at half opacity.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: only paint opacity folded into the color
- confidence: sure

## Animating geometry changes an evenodd fill into a nonzero fill
- where: packages/svg/src/smilGeometry.ts:73 (createGeometryTargets)
- scenario: Import an evenodd path with two same-direction nested contours and animate d between two shapes with that topology → the base path has a hole, but the animated path is lowered without the fill rule and fills the hole.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/animationTypes.ts, packages/svg/src/parse.ts
- size: function
- cause: runtime shape lowering omits parsed fill rule
- confidence: sure

## A seated marker changes the stroke gradient's reference box
- where: packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)
- scenario: Export an open filled path with a bounds-relative gradient stroke and a large seated arrowhead → the stroke is written on a shorter path with the gradient still relative to that new box, shifting colors along the shaft.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shaft trimmed before resolving bounds-relative paint
- confidence: sure

## Path-effect chains reopen with downstream effects baked
- where: packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)
- scenario: Save a live roughen effect sourced from a live tween effect → both are stored as groups. Source linking indexes only mark drafts, so the roughen effect cannot find the tween and reopens as static paths.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftSceneMeta.ts, packages/svg/src/draftSpecs.ts
- size: design
- cause: source resolution excludes live effect groups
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

<!-- done: 33 findings, files read: 46 -->
