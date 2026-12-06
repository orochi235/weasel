## Automatic viewBox crops live text that overflows its box
- where: packages/svg/src/serializeBounds.ts:24 (svgBoundsOf)
- scenario: Export an unwrapped text node with a 20-unit-wide box and a 100-unit-wide line without specifying viewBox. The SVG draws the whole line, but the fallback viewBox ends at the box edge and crops it.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: bounds use the text layout box
- confidence: sure

## A text run inherits the dash offset of the stroke it replaces
- where: packages/svg/src/serializeText.ts:224 (strokeResets)
- scenario: A node has a dashed stroke with dashoffset 5 and a run replaces it with its own dash pattern and no offset. The run should start at offset 0, but the tspan inherits 5 because no reset is emitted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dash attributes omit the default offset
- confidence: sure

## Ending an animation at its begin lets it play for its full duration
- where: packages/svg/src/smil.ts:84 (createTimes)
- scenario: An animation with begin="1s", end="1s", and dur="3s" has no active span. The importer ignores the equal end time and runs it from 1s to 4s.
- evidence: read
- severity: low
- fix:
- size: line
- cause: end duration clamp excludes equality
- confidence: sure

## A finite SMIL animation can be silently retargeted to its parent
- where: packages/svg/src/smil.ts:263 (readSmil)
- scenario: An animate child of a rectangle has href="other.svg#shape". The importer animates the rectangle even though the explicit reference names a different document.
- evidence: read
- severity: low
- fix: packages/svg/src/smilShapes.ts
- size: function
- cause: nonlocal href treated as absent
- confidence: sure

## Mixed SMIL animation tags are evaluated out of document order
- where: packages/svg/src/smil.ts:251 (readSmil)
- scenario: Put a set on opacity before an animate on opacity at the same begin time. The set is emitted after the animate and is treated as the later animation, reversing their document order and which one should win.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tags collected in separate passes
- confidence: sure

## SMIL display values never hide a visible node
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Import a visible rect with a set of display to none. The SMIL reader emits the string "none" and the display target compares it to 0.5, which is false. The rectangle stays visible during playback and after a commit.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilValues.ts, packages/svg/src/underlyingValue.ts
- size: function
- cause: display track and target use different value types
- confidence: sure

## Temporarily showing an initially hidden element leaves it hidden
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Draft a node with hidden=true and drive its display target with a numeric shown track that becomes 1. Sampling 1 clears only the alpha override. The node's hidden flag stays set and the layer remains invisible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview can hide but cannot override committed hidden state
- confidence: likely

## A color animation cannot paint an initially unfilled shape
- where: packages/svg/src/smilPaints.ts:32 (colorLens)
- scenario: A rectangle with fill="none" uses a set to change fill to red. Its draft has fill=null, so the target returns the input data unchanged and the rectangle remains unfilled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lens requires a preexisting paint holder
- confidence: sure

## Path interpolation corrupts compact coordinates
- where: packages/svg/src/smilGeometry.ts:54 (lerpPathData)
- scenario: Interpolate d from "M1.0.2L3.0.4" to "M3.0.4L5.0.6". Both inputs use valid adjacent decimals. At halfway, the writer emits "M20.3L40.5" instead of "M2 .3L4 .5", leaving each command short a coordinate. The path axes writer uses the same reconstruction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric interpolation reuses empty separators
- confidence: sure

## Path interpolation steps between equivalent command lists with different spacing
- where: packages/svg/src/smilGeometry.ts:53 (lerpPathData)
- scenario: Animate d from "M0,0 L10,10" to "M0 0 L20 20". The command lists match and should interpolate, but the comma versus space causes a step at halfway.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: syntax separators compared as commands
- confidence: sure

## A sampled empty path leaves the preceding geometry visible
- where: packages/svg/src/smilGeometry.ts:85 (createGeometryTargets)
- scenario: A set switches a nonempty d to an empty string. shapePath returns null and the target leaves the existing override or authored geometry in place instead of drawing nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty path treated as no update
- confidence: sure

## CSS specificity counts part of a hex-escaped class as a type
- where: packages/svg/src/specificity.ts:10 (identEnd)
- scenario: A rectangle has class="1foo item". The selector .\31 foo incorrectly beats a later .item rule because the parser counts foo as a type after the whitespace terminating the hexadecimal escape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hexadecimal CSS escape scanned as one escaped character
- confidence: sure

## Committing a transform after deleting its node throws
- where: packages/svg/src/smilTransforms.ts:156 (createTransformTargets)
- scenario: Resolve a transform target, delete its leaf, then commit a sampled value. The target holds the deleted leaf and calls scene.setPose on it, which requires the node to exist. A deleted descendant also stops the commit before subsequent live descendants are updated.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cached leaves are written without an existence check
- confidence: sure

## An indefinite set drops its value at the start
- where: packages/svg/src/smil.ts:148 (passKeys)
- scenario: A rect contains a set to opacity 0.5 beginning at 1s with no dur. SMIL holds that value from 1s onward. The importer gives the pass infinite length, computes its first key at 0 × Infinity, then drops that NaN key in laidOut. The remaining key is at Infinity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indefinite hold processed as an infinite repeat pass
- confidence: sure

## A by-only translation is dropped
- where: packages/svg/src/smil.ts:204 (trackOf)
- scenario: A rectangle uses animateTransform with type="translate", by="20 0" and dur="1s". This should translate by 20 units relative to the authored transform. The reader gives passValues a null base and rejects the animation before creating a track.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/smilTransforms.ts
- size: function
- cause: missing neutral transform and implicit additive behavior
- confidence: sure

## A default remove animation never restores the authored transform
- where: packages/svg/src/smil.ts:226 (trackOf)
- scenario: A rect with transform="translate(10 0)" animates translate from 10 to 50 for one second with the default fill mode. After the second the rect should be at 10. The importer always gives transform animations a null base, so the clip holds 50.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilTransforms.ts
- size: design
- cause: no transform rest value on the track
- confidence: sure

## A path morph truncated mid-pass freezes at the previous key
- where: packages/svg/src/smil.ts:224 (trackOf)
- scenario: Animate d from "M0 0L10 0" to "M0 0L30 0" over 2s with repeatCount="0.5" and fill="freeze". The active interval ends at 1s, where the endpoint should be at x=20. laidOut receives lerps=false for paths and inserts the first shape at 1s, so the morph stays at x=10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cutoff sampling bypasses svg-path interpolation
- confidence: sure

## An invalid from value is silently replaced by the underlying value
- where: packages/svg/src/smil.ts:108 (passValues)
- scenario: A rect animates width with from="oops", to="50", and dur="1s". The importer silently turns it into an animation from the authored width, although the supplied from value cannot be read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid and absent values coalesced together
- confidence: sure

## Geometry interpolation discards an animated path's even-odd fill rule
- where: packages/svg/src/smilGeometry.ts:75 (createGeometryTargets)
- scenario: A donut path uses fill-rule="evenodd", two contours with the same winding, and a d animation moving the inner contour. The static import keeps the hole. The binder rebuilds the path from geometry alone, giving it the default nonzero rule, so the hole fills as soon as it animates.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/types.ts
- size: function
- cause: geometry snapshot omits the fill rule
- confidence: sure

## The committed points target misreads compact SVG point lists
- where: packages/svg/src/smilGeometry.ts:102 (createGeometryTargets)
- scenario: A polygon starts with points="0,0 10-5 20,0" and animates points. The static polygon's parser reads 10 and -5 as separate numbers, but the target's getter converts "10-5" with Number and returns NaN in the wrong-length list.
- evidence: read
- severity: low
- fix: packages/svg/src/smilValues.ts
- size: line
- cause: geometry and target tokenize point lists differently
- confidence: sure

## An opacity fade can overwrite edits to a text node's runs
- where: packages/svg/src/smilFades.ts:47 (faded)
- scenario: Draft a styled text with an opacity animation, edit a run's text or color, then apply an opacity sample. faded copies all runs from the unfaded import snapshot, replacing the edited run content during playback and on commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale run snapshot replaces live runs
- confidence: sure

## Outlining text removes its exported id and animation decoration
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Serialize a text node with id="caption", text="outline", and a decorate.attrsOf or childrenOf entry for caption. The outline group's id is unset, so the resulting SVG loses both the identifier and the decorations that name it. The same happens when embed falls back to outlines.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: id omitted from replacement group
- confidence: sure

## A trimmed stroke loses its id when it is split from the fill
- where: packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)
- scenario: Serialize an identified filled path with a trimmed stroke and a decoration for its id. Lowering emits separate fill and stroke paths in a group. The group copies the metadata and opacity but omits the id, so it cannot be addressed or decorated.
- evidence: read
- severity: medium
- fix: packages/svg/src/openSubpathFill.ts
- size: line
- cause: id omitted when replacing a path with a group
- confidence: sure

## A selection export loses the selected node's inherited paint
- where: packages/svg/src/sceneSvgWalk.ts:137 (sceneSvgNodes)
- scenario: Select a child whose fill inherits red from its containing group and export only the child. Its world pose is correct, but tree.get omits parent, so svgNodesFromKit cannot walk ancestor paint and writes the leaf without the red it takes on the canvas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: export tree adapter drops parent links
- confidence: sure

## A semicolon inside a selector escape discards the start of the rule
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: An SVG uses CSS .a\;b { fill: red } to style a class named a;b. The lexer treats the escaped semicolon as a statement terminator, leaving only b as the selector and the intended shape unstyled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rule prelude scan ignores escapes
- confidence: sure

## SVG drop silently removes saved node locks
- where: packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)
- scenario: Drop a scene SVG containing a locked mark. The draft holds locked=true, but unpackSvgFiles uses svgDraftSpecs and only inserts its specs. The imported node is editable because svgDraftSpecs leaves locking for the caller to apply.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftSpecs.ts
- size: function
- cause: ingest drops draft fields applied by the document-open path
- confidence: sure

## Fitting a dropped SVG scales text padding but leaves its other frame metrics at full size
- where: packages/svg/src/unpackFiles.ts:45 (scaleDraftData)
- scenario: Drop a saved text frame with a thick edge and shadow so the viewport fit scales it to one quarter. The pose, font and padding shrink, but the edge width, shadow offset and blur keep their original sizes. The frame looks different from the original scaled uniformly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit-clamp skips text frame metadata
- confidence: sure

## Decorating a hidden node with display produces invalid XML
- where: packages/svg/src/serialize.ts:176 (nodeXml)
- scenario: Serialize an identified hidden node with decorate.attrsOf returning { display: "none" }. The markup gets display from the decoration and then gets a second display attribute from the hidden flag, so the generated SVG fails to parse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hidden attribute injected after attribute deduplication
- confidence: sure

## Unsupported path-effect metadata can erase valid fallback art
- where: packages/svg/src/sceneMetaEffect.ts:32 (effectOf)
- scenario: Open a group containing a visible path and effect metadata for roughen with depends-on="[]". The reader accepts the effect despite its missing source. Reopen treats the empty dependency list as fully resolved, drops the visible path, and inserts an effect that cannot derive any geometry.
- evidence: read
- severity: low
- fix: packages/svg/src/draftSpecs.ts
- size: function
- cause: source arity never checked before replacing fallback paths
- confidence: sure

## An effect using another live effect as its source reopens flattened
- where: packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)
- scenario: Save a roughen effect over a shape and a zigzag over the roughened result. Both live effects are saved as identified groups. During reopen only mark drafts are indexed as possible sources, so the zigzag cannot link to the roughen result and becomes static paths.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftSceneMeta.ts, packages/svg/src/draftSpecs.ts
- size: design
- cause: effect groups are excluded from dependency resolution
- confidence: sure

## Animation base lengths are read in different units from the static shape
- where: packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)
- scenario: In a 200-unit viewport, a rectangle has width="50%" and animates width to 150 with no from value. The shape lowers its initial width to 100, but the animation reader gets the raw "50%" and rejects it as a numeric base, dropping the animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/smilValues.ts
- size: function
- cause: animation reads cascaded syntax before length resolution
- confidence: sure

## Finite repeats expand without a key budget
- where: packages/svg/src/smil.ts:162 (laidOut)
- scenario: Import an SVG with frequent short animation cycles meant to run for many hours, such as a 100ms cycle repeated over a full day. The importer allocates keys for every pass synchronously before returning, which can make the UI stall or run out of memory. The timeline already supports repeating tracks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: finite repeats are eagerly unrolled
- confidence: sure

## Same-type transform animations share the last animation's additive mode
- where: packages/svg/src/smilShapes.ts:55 (stackOf)
- scenario: A translated rect first runs a replacing translate animation, then an additive translate animation. The stack retains only the latter entry for translate, so even the first animation adds to the authored translation instead of replacing it.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/smilBinder.ts, packages/svg/src/smilTransforms.ts
- size: design
- cause: transform stack keyed by function type instead of animation
- confidence: sure

## Invalid selectors in an ordinary comma list fail to invalidate the entire rule
- where: packages/svg/src/stylesheet.ts:169 (parseRuleList)
- scenario: A style rule uses rect, :unknown-pseudo { fill: red }. A browser discards the whole ordinary selector list. The importer makes rect an independent rule, so the rectangle turns red.
- evidence: read
- severity: low
- fix: packages/svg/src/cascade.ts
- size: function
- cause: ordinary selector lists are split before validation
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
<!-- done: 34 findings, files read: 46 -->
