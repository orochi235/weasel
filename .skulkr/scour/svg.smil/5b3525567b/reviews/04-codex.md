## An ancestor clip does not constrain the automatic viewBox
- where: packages/svg/src/serializeBounds.ts:20 (svgBoundsOf)
- scenario: A 1,000-unit-wide path clipped by its group to a 100-unit-wide rectangle gives the exported document a 1,000-unit-wide viewBox. The visible 100-unit region should determine the automatic framing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group clips ignored by bounds walk
- confidence: sure

## A set with the default indefinite duration produces NaN key times
- where: packages/svg/src/smil.ts:147 (passKeys)
- scenario: An SVG uses `<set attributeName="opacity" to="0.5" begin="1s"/>` without a duration, as usual for a permanent change. Its pass is Infinity and its first key is 0 times Infinity. The importer produces a NaN timestamp and an infinitely looping timeline instead of a change at one second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indefinite simple duration treated as a finite repeat period
- confidence: sure

## A finite repeat count expands directly into an unbounded number of clip keys
- where: packages/svg/src/smil.ts:162 (laidOut)
- scenario: Importing a short animation with a very large finite repeat count allocates keys for each pass synchronously and can exhaust memory or keep the import from returning. A repeated track can represent the repeated interval without allocating one key set per pass.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: eager repeat expansion proportional to the declared repeat count
- confidence: sure

## An explicit malformed from value is silently replaced with the base
- where: packages/svg/src/smil.ts:108 (passValues)
- scenario: A circle with r="5" and an animation from="invalid" to="10" imports as a valid 5-to-10 animation with no warning. The stated from value cannot be read and should follow the function's invalid-value warning path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent and invalid values share the nullish fallback
- confidence: sure

## A transform animation without freeze never restores the target transform
- where: packages/svg/src/smil.ts:204 (trackOf)
- scenario: A rect translated by 10 animates to a translation of 30 for one second with default fill="remove". The exporter to clip always sets the transform base to null, so the imported animation holds 30 after release instead of returning to the rect's translation of 10.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: transform tracks have no representation for release to the underlying transform
- confidence: sure

## A by-only additive animation applies the base twice
- where: packages/svg/src/smil.ts:216 (trackOf)
- scenario: A circle with r="10" and an additive animation by="5" starts at 20 and reaches 25. passValues first builds 10 to 15, then trackOf adds 10 again. The animation should start at 10 and reach 15.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: by-only values are built on the base before additive composition
- confidence: sure

## A SMIL display animation passes strings into a numeric visibility target
- where: packages/svg/src/smilBinder.ts:137 (own)
- scenario: A visible SVG rect with a timed set of display to "none" stays visible in the clip. SMIL samples the string "none", but the bound target only hides on values less than 0.5, so its comparison with "none" fails.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilValues.ts, packages/svg/src/underlyingValue.ts
- size: function
- cause: import and binder use different display value representations
- confidence: sure

## Sampling a compact path can merge two coordinates
- where: packages/svg/src/smilGeometry.ts:54 (lerpPathData)
- scenario: Interpolating `M10-5L20-5` and `M20-3L30-3` works while the negative coordinates delimit the tokens, but interpolating `M10-5L20-5` and `M20+5L30+5` at 0.75 emits `M17.52.5L27.52.5`. The positive sign that served as a delimiter was removed, so the resulting coordinates differ from (17.5, 2.5) and (27.5, 2.5). The axis reconstruction uses the same concatenation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reconstructed path numbers reuse empty separators
- confidence: sure

## An empty animated path keeps the previous geometry on screen
- where: packages/svg/src/smilGeometry.ts:85 (reshow)
- scenario: A bound d target shown or committed as the empty string should clear its path. Shape lowering returns null for an empty d, leaving the previous path in the override or scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no drawable path is treated as a failed update
- confidence: sure

## Text converted to outlines loses the original element id
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Export text with id="heading" in outline mode, or in embed mode when its face cannot be embedded. The replacement group has no id, so stylesheet selectors, references, and serializeSvg's id-keyed decoration no longer reach the text.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement group copies opacity, hidden, and meta but omits id
- confidence: sure

## Outlined text can fall outside the automatically generated viewBox
- where: packages/svg/src/serialize.ts:61 (serializeSvg)
- scenario: Export an outlined text node whose unwrapped line extends past its declared box. The exported path follows the entire line, but auto framing reads only the original text box width and crops the overflow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bounds calculated before text-to-path conversion
- confidence: sure

## Warming plain live text skips the font used to compute its first-line offset
- where: packages/svg/src/warm.ts:31 (svgNeeds)
- scenario: A live text node names a lazily registered font and has no script runs, fit, or custom layout. warmSvg loads no font for it, while textXml reads the font's cached ascent and descent for its dy. The same export places the text differently before and after the font has been loaded by another operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: needs collection omits the font read by halfLeadingFor
- confidence: sure

## Imported marker registrations stay alive after their scenes are discarded
- where: packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)
- scenario: A long-lived editor imports and closes many SVGs with distinct custom arrowhead paths. Each path stays in the global marker registry after the corresponding scene is closed. The draft converter drops the disposer, so even imports that draft no retained nodes can keep new marker entries forever.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpackFiles.ts
- size: design
- cause: global marker registrations have no import or scene lifetime owner
- confidence: sure

## SMIL animations with a nonlocal href animate their parent
- where: packages/svg/src/smil.ts:263 (readSmil)
- scenario: A rect contains an animate element with href="other.svg#shape". The importer attaches its track to the containing rect. The containing rect is only the implicit target when href is absent. An unsupported external reference should be reported and skipped.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts
- size: line
- cause: explicit nonfragment targets use the omitted-href fallback
- confidence: sure

## Paced SMIL animation obeys keyTimes that it should ignore
- where: packages/svg/src/smil.ts:130 (passKeys)
- scenario: An animation moving x through 0, 10 and 100 with calcMode="paced" and keyTimes="0;0.5;1" hits 10 halfway through. At constant speed it should hit 10 one tenth of the way through.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit keyTimes bypass distance-based timing
- confidence: sure

## An explicitly inherited opacity is reset to one when a SMIL animation releases it
- where: packages/svg/src/underlyingValue.ts:23 (underlyingValueOf)
- scenario: A rect with opacity="inherit" under a group with opacity="0.5" animates opacity temporarily. Its release key is 1 even though the SVG underlying value is 0.5, making the ending frame visibly too opaque.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit inherit only follows parents for implicitly inherited properties
- confidence: sure

## An escaped semicolon in a CSS selector drops the entire rule
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: A stylesheet uses `.price\;retail { fill: red }` to select a shape with class="price;retail". The prelude scanner treats the escaped semicolon as a statement terminator, so the selector never applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: statement delimiter scanning skips strings but misses escapes
- confidence: sure

## A hexadecimal escape in a class selector can inflate its specificity
- where: packages/svg/src/specificity.ts:12 (identEnd)
- scenario: `.\31 abc` selects class="1abc" and should tie a later `[class="1abc"]` rule, which wins on source order. The scanner treats the space terminating the escape as a selector separator and counts abc as a type. The earlier class rule incorrectly wins.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hexadecimal CSS escapes are scanned as two-character escapes
- confidence: sure

## A hidden symbol instance is discarded even when hidden content is kept
- where: packages/svg/src/use.ts:56 (parseUse)
- scenario: Open an SVG with keepHidden enabled and a visible use instance whose referenced symbol has display="none". The symbol's instance is dropped completely. Keeping hidden content should preserve the instance with its hidden flag, as it does for a use instance referencing a hidden group.
- evidence: read
- severity: low
- fix: packages/svg/src/parse.ts
- size: function
- cause: symbol special case bypasses the keepHidden path
- confidence: sure

## Exporting a nested selection drops paint inherited from its ancestors
- where: packages/svg/src/sceneSvgWalk.ts:138 (sceneSvgNodes)
- scenario: A selected child with inherited fill is red on the canvas because its parent group specifies red. Exporting just the child starts there and passes a tree with no parent links, so svgNodesFromKit cannot seed its inherited paint from the group. The child's world pose is preserved but its fill changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: world-pose tree projection drops the parent links needed for paint inheritance
- confidence: sure

## Hiding a decorated element can write two display attributes
- where: packages/svg/src/serialize.ts:176 (nodeXml)
- scenario: Serialize a hidden node with id="shape" and a decorate.attrsOf callback returning display="inline" for that id. The serializer adds display="none" after decoration, leaving two display attributes. An XML reader rejects the entire SVG.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hidden attribute inserted after decoration without collision handling
- confidence: sure

## Decoration can rename the id used to associate SVG content and animations
- where: packages/svg/src/serialize.ts:166 (nodeXml)
- scenario: A caller decorates a node of id="shape" with an attrsOf result containing id="other". The serializer silently writes id="other", leaving existing references to shape unresolved and potentially duplicating another node's id.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decoration can replace the reserved id
- confidence: sure

## Seated arrowheads change the coordinates of a bounds-relative shaft paint
- where: packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)
- scenario: Serialize a path with a seated end marker and a stroke gradient with units="bounds". The stroke is emitted on a shortened path with the same objectBoundingBox gradient, so the gradient ends at the shaft's cut instead of at its authored end. Trimmed strokes already resolve bounds-relative gradients against the uncut path for the same reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shortened shaft reuses the original bounding-box paint
- confidence: sure

## A display preview cannot reveal a node that is hidden in the imported scene
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Bind a display target to a node whose imported scene state is hidden. While playing a value of 1, show clears its alpha-zero ply but leaves the scene node hidden, so the node never appears until a committed set changes that flag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: display preview can suppress drawing but cannot override base hidden state
- confidence: sure

## Animating fill-opacity on a group fades images under it
- where: packages/svg/src/smilFades.ts:53 (faded)
- scenario: Animate fill-opacity on a group containing both a path and an image. The binder gives both leaves the animated fill factor, and faded writes that factor into image.opacity. SVG fill-opacity changes the path's fill and leaves the image's pixels alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: image opacity takes the fill-channel multiplier
- confidence: sure

## A stroke color animation cannot start painting a shape with no base stroke
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: A rect with default stroke="none" has an animate element specifying explicit red and blue stroke values. The imported color track binds, but the lens returns the data unchanged whenever stroke is absent, so neither color draws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color lens only updates an existing paint holder
- confidence: sure

## Animating a group's stroke width skips translucent children that inherit it
- where: packages/svg/src/smilBinder.ts:142 (own)
- scenario: A group sets stroke="black" and stroke-width="2" and animates stroke-width to 10. Its child path has opacity="0.5" and inherits the stroke in SVG. The import copies the stroke into the child to bake in its extra opacity. The binder updates the group alone, leaving the child's stroke width fixed at 2.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts
- size: design
- cause: stroke length targets skip inherited reach
- confidence: sure

## A fractional repeat of a path morph holds the prior key instead of the interpolated path
- where: packages/svg/src/smil.ts:224 (trackOf)
- scenario: Animate d between compatible path strings with repeatCount="0.5" and fill="freeze". The end key takes the initial path via the stepping branch of laidOut, so no intermediate shape is frozen at the halfway point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fractional-pass interpolation disables the existing SVG path interpolator
- confidence: sure

## Compact point and transform values supported by static SVG fail in SMIL
- where: packages/svg/src/smilValues.ts:83 (transformValue)
- scenario: An animateTransform translate value of "10-5" specifies x=10 and y=-5 in the same SVG number syntax accepted by the static transform parser. The SMIL reader splits only on commas and whitespace and refuses the value. Animated points use the same split and reject compact signed coordinate pairs.
- evidence: read
- severity: low
- fix: packages/svg/src/smilGeometry.ts
- size: function
- cause: animation number lists use a different tokenizer from static SVG
- confidence: sure

## A missing derivation makes a derived mark's stored path reappear in region export
- where: packages/svg/src/sceneSvgWalk.ts:170 (sceneSvgNodes)
- scenario: A derived mark keeps an authored path in data but currently derives no output, for example after losing a source. The canvas's derived painter returns no draw commands. In an export without marks.effect, the null derivation falls through to ordinary leaf painting and can emit the stored path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: absent derivation output and ordinary authored geometry share the fallback
- confidence: sure

## The automatic viewBox excludes the visible stroke outside a text box
- where: packages/svg/src/serializeBounds.ts:31 (svgBoundsOf)
- scenario: Serialize live text with a thick outline and a box fitted to the glyphs. The viewBox uses the text box alone, so the portion of the outline outside the box is clipped despite serializeSvg promising to include strokes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ink expansion runs only for path nodes
- confidence: sure

## Initial blank text lines lose the font's half-leading in live SVG
- where: packages/svg/src/tspanLines.ts:47 (linesXml)
- scenario: Export live text starting with a newline and with known font metrics yielding nonzero half-leading. The first painted character belongs to a tspan with its own dy. That child dy supersedes the root text's dy, so the line moves by the blank-line pitch alone and starts above where the font metrics place it.
- evidence: read
- severity: low
- fix: packages/svg/src/serializeText.ts
- size: function
- cause: the first emitted tspan replaces the root dy when it opens after blank lines
- confidence: sure

## Non-numeric SMIL tracks can throw between discrete keys
- where: packages/svg/src/smil.ts:228 (trackOf)
- scenario: Parse a timed animation of visibility with a positive span, bind the resulting string-valued track through the provided custom target hook, and sample between two keys. SMIL sets step easing but no value interpolator. The sampled-track code cannot derive numeric axes for a string and throws between keys.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: function
- cause: step easing supplied without a discrete value interpolator
- confidence: sure

## Compatible SVG path commands stop interpolating when their spacing differs
- where: packages/svg/src/smilGeometry.ts:53 (lerpPathData)
- scenario: Morph d from "M0,0 L10,10" to "M0 0 L20 20". Both paths have the same commands and operands, but the literal gaps differ, so the path jumps halfway through instead of passing through an intermediate line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interpolation compatibility compares separators as well as commands
- confidence: sure

## A SMIL animation's dangling repeat timing can throw when the first key is after the cut
- where: packages/svg/src/smil.ts:169 (laidOut)
- scenario: A string-valued discrete animation has keyTimes beginning at 0.5 and is cut by repeatDur after a quarter of its pass. The key-time validation accepts the list, then the partial-pass branch dereferences a previous key that does not exist. The importer should reject invalid timing with a warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation allows a first key time later than zero but sampling assumes one at zero
- confidence: sure

## A malformed points list silently draws coordinates past the error
- where: packages/svg/src/shapes.ts:103 (parsePoints)
- scenario: A polygon declares points="0,0 10,0 bad 10,10 0,10". The importer draws the full rectangle because it extracts every numeric match and skips the invalid word. Parsing should stop at the malformed part rather than constructing valid segments across it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number extraction skips malformed separators and content
- confidence: sure

## Converting a stroke to an outline shifts bounds-relative gradient stops
- where: packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)
- scenario: Serialize a rect with a wide outer stroke and a gradient in bounds units. The generated outline has a larger bounding box than the rect, and the same gradient reference now resolves against that larger box. Painting the stroke should keep the gradient aligned to the authored path bounds.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: the replacement geometry changes the gradient's reference box
- confidence: sure

## A CSS string containing the CDATA terminator makes the entire SVG invalid
- where: packages/svg/src/serialize.ts:95 (serializeSvg)
- scenario: A caller supplies a decorate.style body with a CSS selector such as `[data-label="]]>"]`. This is valid CSS but the raw terminator is forbidden in XML character data. The serializer escapes ampersands and less-than signs and leaves the terminator intact, so parsing the output fails.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete escaping of style element character data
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

<!-- done: 38 findings, files read: 46 -->
