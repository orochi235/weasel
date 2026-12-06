## Namespaced metadata export changes the order of interleaved siblings
- where: packages/svg/src/metaXml.ts:15 (namespacedElementXml)
- scenario: Parse a declared metadata element containing `<m:step>A</m:step><m:separator/><m:step>B</m:step>` and serialize it. Both steps come before the separator because the children are emitted by tag bucket. A consumer reading the declared metadata in document order receives a different sequence. The same grouping affects top-level metadata children.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/types.ts, packages/svg/src/metaXml.ts
- size: design
- cause: tag buckets discard sibling order
- confidence: sure

## Nested tspans drop CDATA text
- where: packages/svg/src/nestedTspans.ts:95 (tspanStretches)
- scenario: Import `<text><tspan><![CDATA[Before]]><tspan>After</tspan></tspan></text>`. The outer tspan takes the recursive branch and only emits element and TEXT_NODE children, so Before disappears and does not consume its positions. CDATA is character data and should be included.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: CDATA node type excluded
- confidence: sure

## Splitting a path reuses vertex widths at the wrong anchors
- where: packages/svg/src/openSubpathFill.ts:94 (pathAsSvgDraws)
- scenario: Export a path with two open two-anchor subpaths, an end marker, and vertex widths `[1, 2, 10, 20]`. The marker forces separate paths, each retaining the full width list. The second outline indexes its first anchor at zero and takes the first subpath's width instead of 10.
- evidence: read
- severity: medium
- fix: packages/svg/src/openSubpathFill.ts
- size: function
- cause: per-anchor stroke data copied without remapping
- confidence: likely

## Splitting changes the bounds used to place an object-bounding-box gradient
- where: packages/svg/src/openSubpathFill.ts:78 (pathAsSvgDraws)
- scenario: Serialize a path with a closed triangle at x=0–20 and an unfilled open subpath at x=80–100, with a horizontal bounds gradient. The fill moves to a path containing only the triangle, so SVG spreads the entire gradient across x=0–20 instead of using the original path's x=0–100 bounds.
- evidence: read
- severity: medium
- fix: packages/svg/src/openSubpathFill.ts
- size: function
- cause: geometry split changes the paint frame
- confidence: likely

## Generated paint and clip IDs can collide with node IDs
- where: packages/svg/src/paintServers.ts:36 (PaintServerRegistry.register)
- scenario: Serialize a path whose explicit ID is `grad0` and whose fill is the first linear gradient registered. The gradient and path are both emitted with `id="grad0"`, so the exported document has duplicate IDs and an ID lookup or later round trip cannot reliably refer to the original path. The same collision occurs with `clip0` when a node has that ID and uses a clip.
- evidence: read
- severity: medium
- fix: packages/svg/src/paintServers.ts, packages/svg/src/serialize.ts
- size: function
- cause: generated definition IDs ignore authored IDs
- confidence: sure

## A baked rotation fails to rotate the stroke nib
- where: packages/svg/src/paintThroughMatrix.ts:101 (strokeThroughMatrix)
- scenario: Import a horizontal path with a horizontal broad nib and a 90° rotation on its parent group. The path geometry becomes vertical but the nib remains horizontal, so a formerly thin horizontal mark becomes a wide vertical mark. The nib's axis should follow the baked rotation.
- evidence: read
- severity: medium
- fix: packages/svg/src/paintThroughMatrix.ts
- size: function
- cause: nib direction omitted when baking stroke transforms
- confidence: sure

## A baked mirror puts asymmetric stroke widths on the wrong side
- where: packages/svg/src/paintThroughMatrix.ts:102 (strokeThroughMatrix)
- scenario: Import a rightward line with left/right widths of 2 and 8 on both anchors under `scale(1,-1)`. The line itself stays put, but the broad side should move above it. Both width entries keep their original side, so the broad side remains below.
- evidence: read
- severity: medium
- fix: packages/svg/src/paintThroughMatrix.ts
- size: function
- cause: negative determinant does not swap directional widths
- confidence: sure

## SVG export isolates alpha for painter groups that draw with inherited alpha
- where: packages/svg/src/painterLeaf.ts:97 (lowerGroup)
- scenario: A registered painter returns two overlapping opaque paths in a group with `alpha: 0.5` and no isolation or effects. The renderer applies 0.5 to each draw, making the overlap 0.75 opaque. SVG group opacity composites the paths first, making the overlap 0.5 opaque.
- evidence: read
- severity: medium
- fix: packages/svg/src/painterLeaf.ts
- size: function
- cause: accumulating command alpha exported as isolated opacity
- confidence: sure

## The parser draws children of a root hidden by display:none
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Parse `<svg style="display:none"><rect width="20" height="20"/></svg>`. The root is never checked for display, so the rectangle arrives visible. Default import should omit it, and keepHidden import should carry its hidden state.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: root bypasses element visibility handling
- confidence: sure

## A transform on the outermost SVG is ignored
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Parse an SVG with `transform="translate(15 20)"` on its root. Children are lowered under an identity matrix, so a rectangle at the origin stays there. The same transform on a nested SVG is applied.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: root walk starts with an unconditional identity matrix
- confidence: sure

## A valid metadata element named parsererror aborts SVG import
- where: packages/svg/src/parse.ts:82 (readDocument)
- scenario: Parse `<svg xmlns="http://www.w3.org/2000/svg"><parsererror xmlns="urn:app">Saved diagnostic</parsererror><rect width="1" height="1"/></svg>` with that metadata namespace declared. The descendant's name is mistaken for the DOM parser's error document, losing the rectangle and metadata.
- evidence: read
- severity: low
- fix: packages/svg/src/parse.ts
- size: line
- cause: parser error detection matches any descendant by name
- confidence: sure

## Prefixed SVG elements are rejected or dropped
- where: packages/svg/src/parse.ts:85 (readDocument)
- scenario: Parse `<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:rect width="20" height="20"/></s:svg>`. Reading tagName compares s:svg to svg and rejects the document. A prefixed rectangle under an unprefixed root likewise misses the leaf dispatch, despite belonging to the SVG namespace.
- evidence: read
- severity: low
- fix: packages/svg/src/parse.ts, packages/svg/src/hiddenElement.ts, packages/svg/src/use.ts, packages/svg/src/lengths.ts, packages/svg/src/elements.ts
- size: design
- cause: dispatch uses qualified names instead of local names
- confidence: sure

## Baked scaling is lost when a leaf inherits stroke from a group
- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: Parse and reserialize `<g stroke="black" stroke-width="2"><path transform="scale(3)" d="M0 0L10 0"/></g>`. The leaf has baked geometry and width 6, but receives an inherits.stroke flag. Export removes its computed width and the original group width 2 applies to the already scaled geometry.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/groupPaint.ts
- size: design
- cause: inherited stroke decision ignores the baked coordinate frame
- confidence: sure

## The parser drops declared namespace metadata on use and nested viewport elements
- where: packages/svg/src/parse.ts:254 (parseElement)
- scenario: Import a `<use href="#shape" m:label="Instance"/>` or a nested `<svg m:label="Panel">` with the metadata namespace declared. The branches return drawn children or a wrapper without collecting the element's metadata, so the labels disappear on re-export. Other rendered elements retain them.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: viewport and use branches bypass metadata collection
- confidence: sure

## A clip wrapper prevents its leaf's geometry animation from binding
- where: packages/svg/src/parse.ts:267 (parseElement)
- scenario: Import a clipped rectangle with an ID and an animation of its width. The wrapper gets the ID, while noteShape records the rectangle's geometry against that same ID. The binder looks up the wrapper and declines to bind because the wrapper has no path to resize.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: clip wrapper takes the leaf identity
- confidence: sure

## Image patterns interpret dimensions as unitless numbers
- where: packages/svg/src/patterns.ts:136 (readImagePattern)
- scenario: Import a user-space pattern with `width="1in" height="1in"` and a tile image that fills it at `width="96px" height="96px"`. The importer rejects this supported shape because parseFloat gives 1 and 96. With both dimensions spelled 1in it accepts the pattern, but imports a one-unit tile instead of a 96-unit tile.
- evidence: read
- severity: medium
- fix: packages/svg/src/patterns.ts
- size: function
- cause: tile and image dimensions bypass SVG length resolution
- confidence: sure

## Image pattern import silently stretches images with default aspect-ratio fitting
- where: packages/svg/src/patterns.ts:145 (readImagePattern)
- scenario: Import a user-space 100×100 pattern containing a 2:1 bitmap in a 100×100 image element with no preserveAspectRatio attribute. SVG defaults to centered meet and leaves 25 units above and below the picture. The pattern importer stretches to the square and issues no warning, although it warns for the equivalent explicit `xMidYMid meet`.
- evidence: read
- severity: medium
- fix: packages/svg/src/patterns.ts
- size: line
- cause: omitted preserveAspectRatio bypasses the approximation warning
- confidence: sure

## Image pattern import ignores image opacity and display
- where: packages/svg/src/patterns.ts:148 (readImagePattern)
- scenario: Lower a user-space pattern with a single tile-filling image that has `opacity="0.25"` or `display="none"`. The image passes the structure check and the imported paint retains neither property, so dim or empty tiles become fully visible.
- evidence: read
- severity: medium
- fix: packages/svg/src/patterns.ts
- size: function
- cause: image pattern matching checks geometry alone
- confidence: sure

## Nested tspans with display:none still draw and consume positions
- where: packages/svg/src/nestedTspans.ts:93 (tspanStretches)
- scenario: Parse `<text><tspan x="10 30">A<tspan style="display:none">X</tspan>B</tspan></text>`. The traversal emits X and advances the outer position index for it, so B loses x=30. SVG excludes the hidden subtree from both rendering and positioning.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts, packages/svg/src/readRuns.ts
- size: function
- cause: recursive text traversal does not filter display:none
- confidence: sure

## A nested viewport can overwrite the only child's ID or lose its own
- where: packages/svg/src/parse.ts:282 (parseElement)
- scenario: Parse `<svg id="outer"><svg id="panel"><rect id="shape" width="5" height="5"/></svg></svg>`. The nested SVG returns a flat array and readChild overwrites shape with panel on its single result. Add a second rectangle and panel disappears instead. An identified viewport should preserve its identity separately from its descendants.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: viewport identity is assigned after flattening
- confidence: sure

## Nested viewport transform animations have no transform record
- where: packages/svg/src/parse.ts:279 (parseElement)
- scenario: Import a nested SVG with an ID, one rectangle and an animateTransform child that translates the viewport. The clip has a transform track, but the nested viewport branch never calls noteTransform, so the binder cannot bind the track.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: viewport transform bypasses animation bookkeeping
- confidence: sure

## Malformed tile attributes can import successfully and throw on export
- where: packages/svg/src/patterns.ts:114 (readPattern)
- scenario: Import a chunks tile with a valid string color and a numeric JSON bg value in data-weasel-tile. The check accepts it as a TilePatternSpec. Export makes a background shape with that number as its color and passes the value into the XML string escaper, which expects a string and throws.
- evidence: read
- severity: low
- fix: packages/svg/src/patterns.ts
- size: function
- cause: tile payload validation ignores optional fields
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

