## Decoration can append children inside a comment or CDATA section
- where: packages/svg/src/write/decorateXml.ts:34 (closeOf)
- scenario: Export an identified group whose identified child appends a valid comment containing `</g>` via `decorate.childrenOf`. When the parent's hook appends `<title>Parent</title>`, the closing-tag scan counts the commented `</g>` and inserts the title into the child's comment. The title should be a child of the parent group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag scan enters opaque XML markup
- confidence: sure

## Decoration duplicates an existing Unicode attribute name
- where: packages/svg/src/write/decorateXml.ts:21 (withDecoration)
- scenario: Declare `xmlns:m` through `namespaces`, give an identified node metadata attribute `m:étiquette="old"`, and return `{'m:étiquette': 'new'}` from `attrsOf`. The writer keeps the old attribute and appends the same name again, yielding invalid XML instead of replacing its value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ASCII-only attribute name matcher
- confidence: sure

## The default viewBox includes open subpaths the writer omits
- where: packages/svg/src/write/serialize.ts:65 (serializeSvg)
- scenario: Export a solid-filled, unstroked path with a small closed square and a distant open subpath, with open-subpath filling disabled. The body writes only the square, but the default viewBox spans both subpaths, shrinking the artwork when the SVG is fitted to a fixed viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: function
- cause: bounds measured before path drawing normalization
- confidence: sure

## Clip bounding boxes admit artwork the SVG fully clips out
- where: packages/svg/src/write/serializeBounds.ts:27 (svgBoundsOf)
- scenario: Clip a small square at (85, 85) to a right triangle with vertices (0, 0), (100, 0), and (0, 100), and export alongside visible artwork near the origin. The clipped square adds space to the automatic viewBox even though it is outside the triangle and draws no ink.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: clip geometry replaced with its axis-aligned box
- confidence: sure

## A caller's namespace binding can redirect private SVG definitions
- where: packages/svg/src/write/serialize.ts:79 (serializeSvg)
- scenario: Export a conic gradient with `namespaces: { wzl: 'urn:example:metadata' }`. The writer emits its conic gradient element in the metadata namespace, so the SVG reader does not recognize the definition and cannot restore the conic paint. The caller's metadata and the private definition need distinct namespace bindings.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/svgTag.ts
- size: design
- cause: private prefix shared with caller namespaces
- confidence: sure

## Outlined paths suppress warnings for unregistered markers
- where: packages/svg/src/write/serialize.ts:341 (pathXml)
- scenario: Export a nib stroke with `markerEnd: 'custom-arrow'` before registering that marker and supply `onWarn`. The outline and shaft omit the head and the callback receives no missing-marker warning. The same missing marker on a plain stroke produces a warning.
- evidence: read
- severity: low
- fix: packages/svg/src/write/strokeAttrs.ts
- size: function
- cause: alignment warning suppression also discards marker diagnostics
- confidence: sure

## Warming skips lazy paint used by an outlined marker
- where: packages/svg/src/write/warm.ts:26 (svgNeeds)
- scenario: Give a marker an independently painted fill of a lazy registered paint kind, then attach it to a stroke drawn as an outline, such as a nib stroke. `await warmSvg(nodes)` sees only the stroke and node paints. During serialization the outlined head registers its own paint, whose loader was skipped, so its vector definition is missing.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/strokeOutlineSvg.ts
- size: function
- cause: paint pre-pass omits marker parts drawn in the body
- confidence: sure

## Warming live text skips run faces used for automatic bounds
- where: packages/svg/src/write/warm.ts:36 (svgNeeds)
- scenario: Export live text in a narrow box with a long ordinary run in a registered lazy face different from the node's base face. With default options, `warmSvg` loads the base face only, but the automatic viewBox measures the run through `textInkBox` and `layoutTextPose`. It may size the viewBox from fallback metrics and crop the text when an SVG viewer renders in the requested face.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default bounds measurement omitted from font discovery
- confidence: sure

## The automatic viewBox crops scaled outlines of screen-width strokes
- where: packages/svg/src/write/serializeBounds.ts:54 (leafBox)
- scenario: Put a horizontal path with a 4px stroke and per-vertex widths of 4 under a group scaled by 3. The writer emits a filled outline that scales with the group to 12 units thick, but the default viewBox measures the stroke as 4 units thick in root space. The exported SVG clips the outer portions of the outline.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: bounds use non-scaling stroke semantics for a scaling outline
- confidence: sure

## A missing separate mid-marker path drops the shaft's opacity
- where: packages/svg/src/write/serialize.ts:371 (pathXml)
- scenario: Export a rounded-corner polyline at opacity 0.5 with an unregistered `markerMid` key. The corner makes `drawsMidApart` true, so the shaft omits its opacity in anticipation of a wrapper. Since the key has no drawing, `midSitesPath` returns null, the wrapper is skipped, and the shaft renders at full opacity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: opacity deferred to a wrapper that may not be written
- confidence: sure

## Rotating a circular path expands its automatic viewBox
- where: packages/svg/src/write/serializeBounds.ts:55 (leafBox)
- scenario: Export a filled circular path of radius 50 with a 45-degree rotation. Its visible bounds are still 100 by 100, but the writer rotates the four corners of the circle's bounding square and returns a viewBox about 141 by 141, giving the circle excess padding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transforms the local bounding rectangle instead of the path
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
<!-- done: 11 findings, files read: 10 -->
