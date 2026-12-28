## A same-name tag inside a comment misplaces another node's decoration
- where: packages/svg/src/write/decorateXml.ts:30 (closeOf)
- scenario: Give a child group a raw decoration containing the valid XML comment `<!-- <g> -->`, then give its parent group an animation child. The closing-tag search counts the comment's fake start tag, never finds the parent's close, and drops the parent's animation. Comments should have no effect on where the child is inserted.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/decorateXml.ts
- size: function
- cause: closing-tag scanner interprets comments as markup
- confidence: sure

## A copied group's paint decoration bleeds into children with their own paints
- where: packages/svg/src/write/serialize.ts:297 (groupXml)
- scenario: Decorate a source group with a `fill-opacity` animation, declare that property only in the source's `paintedOf`, and serialize a named copy whose child has its own opaque fill. The copy takes the source's animation through the `childrenOf` fallback, but its child gets no `fill-opacity="1"` reset and fades with the group. That child should behave like its counterpart under the source.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: line
- cause: copied markup fallback omits the associated paint declarations
- confidence: sure

## The default viewBox clips baked pixel-width outlines under scaled groups
- where: packages/svg/src/write/serializeBounds.ts:54 (leafBox)
- scenario: Put a horizontal unfilled path with a 4 px stroke and a round nib under a group scaled by 3. The writer warns that it bakes the nib stroke to a filled outline, which makes the emitted outline 12 units thick. The bounds still measure a 4-unit non-scaling stroke and the default viewBox clips both sides of the outline.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts, packages/svg/src/write/pathForm.ts
- size: function
- cause: bounds choose the stroke's authored units before checking its emitted form
- confidence: sure

## An unused open subpath can dominate the default viewBox
- where: packages/svg/src/write/serializeBounds.ts:47 (leafBox)
- scenario: Serialize a filled closed square and a distant open segment in the same polygon path, with no stroke and the fill restricted to closed subpaths. The body writes only the square after `pathDrawn`, but the viewBox includes the distant invisible segment and makes the visible drawing tiny.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: function
- cause: bounds measure the path before the fill/marker decomposition
- confidence: sure

## A group's paint reset can erase an explicit text opacity on wrapped runs
- where: packages/svg/src/write/serialize.ts:182 (nodeXml)
- scenario: Place text with its own colored fill at opacity 0.5 in a group declaring a fill at opacity 0.25. Supply a plain styled run that takes the text's fill. `fitLeafXml` correctly leaves 0.5 on the text, but injects `fill-opacity="1"` onto the tspan because the outer group declares that property. The run draws fully opaque instead of taking 0.5 from the text.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/groupPaintXml.ts
- size: function
- cause: leaf paint fitting resets descendants without tracking intervening paint
- confidence: sure

## Trim splitting drops the source decoration of a copied path
- where: packages/svg/src/write/pathForm.ts:15 (strokesAsWritten)
- scenario: Serialize a named copied path with a fill and a centered stroke trimmed to half the perimeter. A decoration supplied for the source id is inherited by the untrimmed copy, but splitting it into fill and stroke through `withTrimDrawn` uses `drawsAsGroup`, which keeps the id and loses `copyOf` before `nodeXml` reads it. The copy loses the source's decoration as soon as the trim starts cutting.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: replacement group drops copy provenance
- confidence: sure

## Warming live SVG skips run fonts that its default viewBox measures
- where: packages/svg/src/write/warm.ts:36 (svgNeeds)
- scenario: Register a lazy custom font and name it on a long ordinary run in a narrow live text node with wrapping disabled. Call `warmSvg` and `serializeSvg` with default options. The run's font is skipped because there is no explicit layout, outline mode, shrink fit, or script override, but the default viewBox measures the runs via `textInkBox` and `layoutTextPose`. It can be narrower than the line drawn by a viewer with the specified font, when the real metrics were available to warm.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/warm.ts
- size: function
- cause: resource discovery omits the implicit bounds layout
- confidence: sure

## An inherited mid marker is drawn on both the rounded shaft and the marker carrier
- where: packages/svg/src/write/serialize.ts:211 (leafInherits)
- scenario: Put a path with a rounded interior corner under a group whose stroke declares an opaque mid marker. Give the child that resolved stroke and set `inherits.stroke`, as for a styled SVG group. The writer puts the mid marker on a separate carrier, but still lets the shaft inherit the group's native `marker-mid`. SVG draws extra heads on the shaft's rounded-corner vertices as well as the authored head on the carrier.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/paint/groupPaintXml.ts
- size: function
- cause: moving mid markers apart does not clear stroke inheritance
- confidence: sure

## A reduced output size can clip a non-scaling stroke in the default viewBox
- where: packages/svg/src/write/serialize.ts:65 (serializeSvg)
- scenario: Export a 100-by-40 filled rectangle and a 100-unit horizontal path along its top with a 10 px butt-cap stroke. Request output dimensions of 50 by 22.5 and use the default viewBox. The writer chooses `0 -5 100 45`, so the line's center lands 2.5 px below the viewport edge, but its stroke reaches 5 px above its center. The upper 2.5 px are clipped. The same viewport can contain all the ink if the framing accounts for the requested scale.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/write/serializeBounds.ts
- size: design
- cause: default bounds ignore the output viewport's scale
- confidence: sure

## A custom namespace can displace the writer's private SVG namespace
- where: packages/svg/src/write/serialize.ts:79 (serializeSvg)
- scenario: Serialize a conic-filled path with metadata from a document that uses the prefix `wzl` for its own URI. Passing that namespace through is allowed by the options. The root binds the custom URI and the writer reuses that binding for its conic gradient element. The reader classifies that element as foreign and fails to restore the conic gradient.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/write/serializeOptions.ts
- size: design
- cause: fixed internal prefix collides with a caller's namespace binding
- confidence: sure

## Decoration can duplicate a valid namespaced attribute whose local name contains a period
- where: packages/svg/src/write/decorateXml.ts:21 (withDecoration)
- scenario: Serialize a named group with declared metadata `app:export.version="1"` and use `attrsOf` to set `app:export.version` to `2`. A period is legal in an XML local name, but the replacement regex skips the original attribute. The duplicate expanded attribute name makes the exported SVG fail to parse.
- evidence: read
- severity: low
- fix: packages/svg/src/write/decorateXml.ts
- size: function
- cause: attribute matching uses an incomplete XML name grammar
- confidence: sure

## The idPrefix guarantee omits ids carried in namespaced metadata
- where: packages/svg/src/write/serializeOptions.ts:75 (SerializeOptions.idPrefix)
- scenario: Export two inline SVGs from documents with a custom metadata element `<app:item id="details">`, using a different `idPrefix` for each. Both documents still declare `id="details"` because metadata is written verbatim. The public option promises to begin every id the document writes, so callers using the documented isolation guarantee can still get duplicate ids on the page.
- evidence: read
- severity: low
- fix: packages/svg/src/write/serializeOptions.ts
- size: line
- cause: option contract omits the unscoped metadata exception
- confidence: sure

## Files read

packages/svg/src/write/coverage.ts
packages/svg/src/write/decorateXml.ts
packages/svg/src/write/idPrefix.ts
packages/svg/src/write/pathForm.ts
packages/svg/src/write/prettyXml.ts
packages/svg/src/write/serialize.ts
packages/svg/src/write/serializeBounds.ts
packages/svg/src/write/serializeOptions.ts
packages/svg/src/write/strokeAttrs.ts
packages/svg/src/write/warm.ts

<!-- done: 12 findings, files read: 10 -->
