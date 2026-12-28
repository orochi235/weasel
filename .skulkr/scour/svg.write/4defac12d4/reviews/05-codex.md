## Parent decorations can land inside a descendant's XML comment
- where: packages/svg/src/write/decorateXml.ts:30 (closeOf)
- scenario: Serialize an identified group containing an identified path. Return `<!-- </g> -->` from the path's childrenOf callback and `<title>Layer</title>` from the group's callback. The scan treats the closing tag inside the comment as the group's end and inserts the title inside the comment, so the group loses its title.
- evidence: read
- severity: low
- fix: packages/svg/src/write/decorateXml.ts
- size: function
- cause: tag scanner matches tags inside comments, CDATA, and processing instructions
- confidence: sure

## A fully trimmed path still emits an empty wrapper when it has a frame
- where: packages/svg/src/write/serialize.ts:292 (groupXml)
- scenario: Give a framed, identified, stroke-only path an empty trim window. Path classification returns `nothing`, but the trim pass leaves an empty frame group and the writer emits an anonymous transformed `<g></g>` for a nonidentity frame. The same trim on an unframed path emits nothing.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/trimmedStroke.ts
- size: function
- cause: empty synthetic frame survives removal of its only child
- confidence: sure

## A root xml:id can collide with a minted paint ID
- where: packages/svg/src/write/serialize.ts:56 (serializeSvg)
- scenario: Export a gradient-filled rectangle with `namespaces: { xml: 'http://www.w3.org/XML/1998/namespace' }` and `documentMeta: { xml: { attrs: { id: 'grad0' } } }`. The root gets `xml:id="grad0"` and the first gradient gets `id="grad0"`. The paint reference no longer names a unique element.
- evidence: read
- severity: low
- fix: packages/svg/src/meta/metaXml.ts
- size: function
- cause: ID collection skips metadata attributes on emitted hosts
- confidence: sure

## Rebinding the writer's namespace prefix misnames its private attributes
- where: packages/svg/src/write/serialize.ts:79 (serializeSvg)
- scenario: Export an outlined variable-width stroke and declare `namespaces: { wzl: 'urn:my-app' }` for application metadata. The emitted stroke width and outline role use that application namespace, so a namespace-aware reader sees the application as their owner. The exporter needs to preserve the application's binding and use a separate binding for its own vocabulary, or reject the conflict explicitly.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeOptions.ts
- size: function
- cause: caller namespace suppresses the required private binding
- confidence: sure

## Downscaled output can crop non-scaling strokes
- where: packages/svg/src/write/serialize.ts:65 (serializeSvg)
- scenario: Export a filled 1000-by-1000 rectangle with a 10-pixel non-scaling stroke and request a 100-by-100 SVG without a custom viewBox. Automatic bounds reserve five document units at each edge, which display as about half a pixel, while the stroke still needs five pixels at each edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: design
- cause: fixed one-document-unit-per-pixel bounds despite explicit viewport size
- confidence: sure

## Automatic bounds use a transformed local bounding rectangle for rotated paths
- where: packages/svg/src/write/serializeBounds.ts:53 (leafBox)
- scenario: Export a thin diagonal stroked line rotated until it is horizontal, or a circle inside a group rotated 45 degrees. The result is framed by the corners of its pre-rotation bounding rectangle. The horizontal line gets large vertical margins, and the circle's viewBox grows by a factor of about 1.41 despite its silhouette staying the same size.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: function
- cause: mapping a local axis-aligned bounding box before measuring world-space extrema
- confidence: sure

## The viewBox treats baked pixel-width outlines as native non-scaling strokes
- where: packages/svg/src/write/serializeBounds.ts:52 (leafBox)
- scenario: Export a variable-width or nib stroke with width `{ px: 10 }` inside a group scaled up fourfold. The writer turns it into filled outline geometry in the group's coordinates, so the outline grows with the group. Bounds instead measure the stroke after the transform at its original pixel width and can crop the outline.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/write/pathForm.ts
- size: function
- cause: bounds dispatch on authored width instead of written stroke form
- confidence: sure

## Coverage declares shrink-to-fit round-tripped after the writer bakes it away
- where: packages/svg/src/write/coverage.ts:24 (NODE_COVERAGE)
- scenario: Export a text node with `fit: 'shrink'` and reopen the SVG. The text mode pass removes fit and writes the fitted font sizes. The reopened node lacks the fit behavior when its box changes, despite coverage marking fit as kept.
- evidence: read
- severity: low
- fix: packages/svg/src/text/textModes.ts, packages/svg/src/text/serializeText.ts, packages/svg/src/write/serializeOptions.ts
- size: design
- cause: coverage equates settled geometry with preserved fitting behavior
- confidence: sure

## A trimmed copy loses its source decoration when it splits into parts
- where: packages/svg/src/write/serialize.ts:193 (nodeXml)
- scenario: Export a copied path with its own id, a fill, and a partially trimmed stroke. Return a title only for its source id in `childrenOf`. The trim pass creates a group to hold the whole fill and cut stroke. That group keeps the copy's id but loses its `copyOf` field, so the writer never asks for the source title.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: split-node lowering drops the decoration fallback key
- confidence: sure

## A rounded path can lose its opacity when its mid marker cannot be drawn
- where: packages/svg/src/write/serialize.ts:371 (pathXml)
- scenario: Export a 50%-opaque rounded polygon with an unregistered mid marker. The writer attempts the separate mid-marker path and holds opacity back for the joint wrapper. The marker lookup yields no placements, so the early return writes the original path at full opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/midMarks.ts, packages/svg/src/write/pathForm.ts
- size: function
- cause: opacity placement assumes a predicted auxiliary element exists
- confidence: sure

## A zero-width path can still draw a user-sized marker
- where: packages/svg/src/write/strokeAttrs.ts:141 (strokeAttrsFor)
- scenario: Set a path stroke's width to zero and give it an explicitly sized end marker with its own solid fill. The kit suppresses the marker at zero width, as the outlined-stroke path already does. The native-stroke branch leaves a normal marker-end reference to a userSpaceOnUse marker, so SVG still draws it.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: native path marker attributes ignore zero stroke width
- confidence: sure

## An unfilled open tail can enlarge the viewBox of a filled path
- where: packages/svg/src/write/serializeBounds.ts:51 (leafBox)
- scenario: Export a fill-only compound path with a closed icon and a long open subpath, with open-subpath filling disabled. The writer emits only the closed icon, but automatic bounds include the authored open subpath and shrink the icon within the exported frame.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/write/pathForm.ts
- size: function
- cause: bounds use raw path geometry before fill-only subpaths are selected
- confidence: sure

## Clip bounds can include a distant leaf the clip hides completely
- where: packages/svg/src/write/serializeBounds.ts:27 (svgBoundsOf)
- scenario: Add a triangle clip to a group, with its vertices at (0,0), (100,0), and (0,100). Put a small visible square near (0,0) and another near (90,90). Both squares contribute to the viewBox even though the clip fully hides the second, leaving the first square in the corner of a mostly empty export.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: design
- cause: clip silhouette reduced to its axis-aligned bounding box
- confidence: sure

## Warm-up misses lazy paint kinds introduced by outlined marker heads
- where: packages/svg/src/write/warm.ts:27 (svgNeeds)
- scenario: Give a nib-stroked path a registered marker whose own fill uses a lazy paint kind and whose shaft is solid. `await warmSvg(nodes)` never loads the head's paint kind because the pre-pass only registers the shaft and fill. Export registers the head's paint while emitting the outline, after warm-up, and falls back because the paint kind is still unloaded.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/strokeOutlineSvg.ts
- size: function
- cause: paint discovery stops before marker head paints are generated
- confidence: sure

## Warm-up skips run fonts needed by the default live-text viewBox
- where: packages/svg/src/write/warm.ts:37 (svgNeeds)
- scenario: Put a long run in a lazily registered font that differs from the text node's base family. Give the node a narrow box and export live text with the default viewBox and no custom layout. Warm-up requests the base face but skips the run face. The bounds pass still lays out the run and tries to measure its glyphs, so it can frame only the box or fallback metrics before the actual font loads.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts, packages/svg/src/write/serializeOptions.ts
- size: design
- cause: font discovery omits the implicit bounds layout
- confidence: sure

## Replacing a metadata attribute with a Unicode name can produce invalid XML
- where: packages/svg/src/write/decorateXml.ts:21 (withDecoration)
- scenario: Export an identified path with a declared metadata attribute `app:étiquette`, and return a replacement for that same key from `attrsOf`. The ASCII attribute-name matcher leaves the original attribute in place and appends the replacement, so an XML parser rejects the duplicate attribute.
- evidence: read
- severity: low
- fix: packages/svg/src/write/decorateXml.ts
- size: line
- cause: ASCII-only attribute name matching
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

<!-- done: 16 findings, files read: 10 -->
