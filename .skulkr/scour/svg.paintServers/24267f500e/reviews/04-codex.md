## Export reorders interleaved children in namespaced metadata

- where: packages/svg/src/metaXml.ts:15 (namespacedElementXml)
- scenario: An application declares a metadata namespace and round-trips a sequence such as `<app:steps><app:move/><app:wait/><app:move/></app:steps>`. The reader groups the two moves by name and the writer emits both before the wait, changing the sequence. The same grouping in metaElementsXml affects direct metadata siblings.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/types.ts
- size: design
- cause: sibling order lost by grouping elements by name
- confidence: sure

## Nested tspans lose CDATA and misalign subsequent character positions

- where: packages/svg/src/nestedTspans.ts:95 (tspanStretches)
- scenario: For `<tspan x="10 20 30"><![CDATA[A]]><tspan>B</tspan>C</tspan>`, the XML DOM exposes A as a CDATA section. The walker skips it and leaves its character cursor unchanged, so A disappears and B and C receive the positions for A and B.
- evidence: read
- severity: low
- size: line
- cause: missing CDATA node type in the text branch
- confidence: sure

## Split paths change the coordinate box of bounds-relative paints

- where: packages/svg/src/openSubpathFill.ts:79 (pathAsSvgDraws)
- scenario: Export a path with a filled closed subpath on the left and a distant open subpath on the right, an explicit openFill of none, and a bounds-relative gradient. The fill is written on just the closed piece and its SVG objectBoundingBox now ends at that piece. The gradient should retain the original whole-path bounds, so the closed piece should show only the corresponding part of the ramp. Splitting marked strokes changes bounds-relative stroke paint the same way.
- evidence: read
- severity: medium
- size: function
- cause: splitting geometry without resolving paint against the original bounds
- confidence: likely

## Split marked strokes reuse the first subpath's vertex widths

- where: packages/svg/src/openSubpathFill.ts:57 (strokeParts)
- scenario: A path has two open two-anchor subpaths, a marker, and vertex widths of 2, 3, 8, and 9 in anchor order. Export splits the path to place the markers but gives both pieces the original array. The second stroke outline uses the first pair instead of 8 and 9.
- evidence: read
- severity: medium
- size: function
- cause: per-anchor stroke data copied without slicing
- confidence: sure

## Split strokes can change which subpath paints on top

- where: packages/svg/src/openSubpathFill.ts:113 (withFill)
- scenario: The first subpath is an open line crossing a later closed subpath, and only the closed subpath fills. With markers and a translucent stroke, the code moves the closed stroke ahead of the open one to put its fill underneath. The closed stroke now paints before the open stroke, reversing the overlap of the strokes and their markers. A separate fill under both would preserve stroke order.
- evidence: read
- severity: low
- size: function
- cause: moving the fill host also moves its stroke
- confidence: likely

## Baked rotations leave object-bounding-box gradients aligned to the new box

- where: packages/svg/src/paintThroughMatrix.ts:31 (fillThroughMatrix)
- scenario: Import a rectangle with a horizontal default linear gradient under a group rotated 90 degrees. The rectangle is rotated into the output coordinates, but the bounds gradient is returned unchanged and lays out horizontally in its new box. SVG rotates the ramp with the rectangle, so it should be vertical.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/groupPaint.ts
- size: design
- cause: the transformed axis-aligned bounds cannot encode the source paint frame
- confidence: sure

## Custom painter export composites ordinary group alpha differently from the renderer

- where: packages/svg/src/painterLeaf.ts:98 (lowerGroup)
- scenario: A painter returns a non-isolated group with alpha 0.5 and two overlapping opaque paths. The renderer fades each path before drawing it, so the overlap has alpha 0.75 on a transparent canvas. SVG group opacity fades the composited group once, leaving alpha 0.5 throughout. The export also needs to distinguish an isolated command, for which the existing SVG behavior is correct.
- evidence: read
- severity: medium
- size: design
- cause: command alpha lowered as isolated SVG group opacity unconditionally
- confidence: sure

## Paint server IDs collide with caller-supplied element IDs

- where: packages/svg/src/paintServers.ts:39 (PaintServerRegistry.register)
- scenario: Export an SVG node with id grad0 and a linear gradient. The first paint server also gets grad0, so the document contains duplicate IDs. Looking up the shape by ID can return the definition and references to the shape can resolve to the wrong element. Pattern and clip IDs have the same allocation problem.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: definition allocator does not reserve existing document IDs
- confidence: sure

## Nested tspans with display none still emit text and consume positions

- where: packages/svg/src/nestedTspans.ts:92 (tspanStretches)
- scenario: For `<tspan x="10 20">A<tspan style="display:none">B</tspan>C</tspan>`, SVG lays out AC and places C at 20. The walker emits a stretch for B, which the run reader only checks for visibility, and uses up the second x position before reaching C.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: text flattening does not filter display-suppressed tspan subtrees
- confidence: sure

## Image tile lengths discard their units during import

- where: packages/svg/src/patterns.ts:136 (readImagePattern)
- scenario: Import a user-space image pattern whose tile and inner image both have width 1in and height 1in. The reader accepts them as matching, then stores a 1-by-1 tile. In SVG it is 96 by 96 user units. The same numeric-prefix comparison can accept mismatched lengths or reject equivalent ones.
- evidence: read
- severity: medium
- size: function
- cause: parseFloat used for SVG length resolution
- confidence: sure

## Absolute stroke trim distances stay in source units when geometry scales

- where: packages/svg/src/metricScale.ts:50 (scaleStroke)
- scenario: Import a SvgNode tree through svgNodesToKitDrafts with a scale(2) group around a 100-unit path whose stroke ends at trim `{ end: { length: 50 } }`. The baking pass produces a 200-unit path and doubles the stroke width but leaves trim at 50, so the stroke now ends a quarter of the way along instead of halfway.
- evidence: read
- severity: medium
- size: function
- cause: absolute trim edges omitted from scaled stroke metrics
- confidence: sure

## Baking a pure rotation leaves a broad nib pointing in its source direction

- where: packages/svg/src/paintThroughMatrix.ts:102 (strokeThroughMatrix)
- scenario: Import an outlined broad-nib stroke with its stored nib angle under a group rotated 90 degrees. The parser rotates the path without retaining a group transform, but the nib angle stays fixed. A segment that was wide across the nib can become thin along it instead of retaining its width under rotation.
- evidence: read
- severity: medium
- size: function
- cause: directional stroke geometry is not transformed with the path
- confidence: sure

## Root display none is ignored on import

- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Parse an SVG with `<svg display="none"><rect width="20" height="20"/></svg>`. The child walk starts at the rectangle, so the default parse returns a visible rectangle. With keepHidden the content should be retained as hidden, and without it there should be no drawable nodes.
- evidence: read
- severity: medium
- size: function
- cause: the root bypasses the display handling used for other containers
- confidence: sure

## Root transform is discarded before parsing children

- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: A standalone SVG 2 document has `transform="translate(20 30)"` on the outer svg and a rectangle at (0, 0). Its parsed rectangle remains at (0, 0), whereas the same transform on a wrapping g is baked and the SVG root should also move its content.
- evidence: read
- severity: medium
- size: function
- cause: root traversal starts with the identity instead of the root transform
- confidence: sure

## A use instance can overwrite its source element's animation geometry

- where: packages/svg/src/parse.ts:361 (parseLeaf)
- scenario: An ordinary rect with id box has a width animation and is followed by a use of box translated 100 units. The source rect records its own geometry and matrix. Lowering the use invokes noteShape for the same DOM element and overwrites that record with the translated instance's matrix, even though the instance does not receive the box ID. Samples targeting the source rect then use the copy's offset. Transform bookkeeping has the same issue.
- evidence: read
- severity: medium
- size: function
- cause: animation target bookkeeping runs when lowering reference copies
- confidence: sure

## A foreign metadata element named parsererror causes a valid SVG to be rejected

- where: packages/svg/src/parse.ts:82 (readDocument)
- scenario: An SVG containing `<parsererror xmlns="urn:app">old report</parsererror>` as application metadata produces a successful XML parse, but readDocument finds the element by tag name anywhere and returns an SVG parse error.
- evidence: read
- severity: low
- size: line
- cause: error detector matches ordinary elements without a namespace check
- confidence: sure

## Namespace-prefixed SVG documents fail the root check

- where: packages/svg/src/parse.ts:85 (readDocument)
- scenario: A well-formed document headed by `<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:rect width="10" height="10"/></s:svg>` is rejected because its qualified root name is s:svg. Accepting the root alone would still leave the child dispatcher comparing qualified names.
- evidence: read
- severity: medium
- fix: packages/svg/src/hiddenElement.ts, packages/svg/src/elements.ts
- size: design
- cause: dispatch uses qualified tag names instead of SVG local names
- confidence: sure

## Large flat nested SVGs are incorrectly rejected as too deeply nested

- where: packages/svg/src/parse.ts:193 (readChildren)
- scenario: A generated drawing puts hundreds of thousands of rects inside one nested svg with no opacity. The nested viewport returns its child array, and spreading the array as push arguments exceeds the JavaScript engine's argument limit. The catch reports excessive nesting although the tree is only three levels deep.
- evidence: read
- severity: low
- size: line
- cause: an unbounded child array is spread into a function call
- confidence: sure

## A clipped leaf loses its own ID inside the synthesized group

- where: packages/svg/src/parse.ts:267 (parseElement)
- scenario: Import `<rect id="box" clip-path="url(#c)">` with a SMIL width animation. The clip wrapper receives box from readChild, while the rectangle is anonymous. The animation still targets box.width and the shape bookkeeping describes a rectangle, but the identified node is a group. The leaf geometry therefore cannot receive the update as the unclipped rectangle can.
- evidence: read
- severity: medium
- size: design
- cause: wrapper substitutes for a leaf-specific animation target
- confidence: likely

## Serialized group inheritance discards a child's baked stroke scale

- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: Import a group that declares a red stroke of width 2, with a rectangle that sets only transform="scale(3)". The child stores the correct width 6 after baking and is marked as inheriting the stroke. On export the inherited stroke attributes are stripped, but the scale is already baked out of the rectangle's transform, so it renders with the group's width 2.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaint.ts, packages/svg/src/groupPaintXml.ts, packages/svg/src/serialize.ts
- size: design
- cause: inheritance flag ignores the difference between transformed metrics
- confidence: sure

## Namespace metadata on nested SVG viewports and use elements is lost

- where: packages/svg/src/parse.ts:282 (parseElement)
- scenario: With an application namespace declared in parse options, a nested svg carries an application ID and a namespaced metadata child. Parsing either returns its drawn children directly or wraps them for opacity, and both paths discard the viewport's metadata. The use branch similarly returns its target's drawing or a wrapper without gathering the referencing element's metadata.
- evidence: read
- severity: medium
- size: function
- cause: special container paths bypass element metadata collection
- confidence: sure

## Deep declared metadata escapes the parser's nesting limit and error return

- where: packages/svg/src/parse.ts:93 (readDocument)
- scenario: Parse a valid document with a declared application namespace and many thousands of nested metadata elements. Metadata collection recurses without the drawing walk's depth limit, and it runs before the try that handles a RangeError. A JavaScript stack overflow can therefore escape parseSvg as an exception.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: function
- cause: unbounded metadata recursion runs before the error boundary
- confidence: sure

## Files read

packages/svg/src/metaXml.ts
packages/svg/src/metricScale.ts
packages/svg/src/nestedTspans.ts
packages/svg/src/openSubpathFill.ts
packages/svg/src/paintServers.ts
packages/svg/src/paintThroughMatrix.ts
packages/svg/src/painterLeaf.ts
packages/svg/src/parse.ts
packages/svg/src/patterns.ts

<!-- done: 22 findings, files read: 9 -->
