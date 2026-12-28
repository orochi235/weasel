## Reusing a metadata element value drops sibling occurrences
- where: packages/svg/src/meta/metaXml.ts:105 (metaElementsXml)
- scenario: Supply a shared `{ attrs: {}, text: 'ready' }` value for two sibling entries in a declared namespace, such as `elements: { status: [ready], summary: [ready] }` → only status is emitted. Both entries should be written under their own names. Repeating one reference in an order list should still emit its target once.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: deduplication uses object identity instead of bucket, name and index
- confidence: sure

## Metadata whitespace marked for preservation disappears when an undeclared child is dropped
- where: packages/svg/src/meta/readMeta.ts:182 (collectNamespacedElement)
- scenario: Parse `<m:separator xml:space="preserve"> <other:marker/> </m:separator>` with only m opted in → the marker is dropped and both spaces are discarded. The spaces should survive as the separator's text.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: the dropped-child whitespace check ignores preserveSpace
- confidence: sure

## A declared metadata label loses nonbreaking spaces between child elements
- where: packages/svg/src/meta/readMeta.ts:44 (orderedContent)
- scenario: With m opted in, parse `<m:label><m:word>10</m:word>&#160;<m:word>kg</m:word></m:label>` → JavaScript trim treats the nonbreaking space as empty, so export joins the words without it. The nonbreaking space is significant text and should survive between the children.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: JavaScript trim discards characters outside the XML whitespace set
- confidence: sure

## Metadata loses inherited xml:space on a second round trip
- where: packages/svg/src/meta/readMeta.ts:139 (collectNamespacedElement)
- scenario: Parse an SVG root with `xml:space="preserve"` containing `<m:label><m:w>A</m:w> <m:w>B</m:w></m:label>` with m opted in. The first parse records the separator, but the SVG root's implicit XML namespace is absent from document metadata and the collected label carries no explicit space mode. The first export therefore loses the directive and the second parse drops the separator. The label should keep its effective space mode when exported.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: inherited space mode affects collection but is left out of the metadata tree
- confidence: sure

## Group boxes are resized on reopen when export omitted a child on a hidden layer
- where: packages/svg/src/meta/sceneMetaFields.ts:137 (groupPoseOf)
- scenario: Export an upright group with box x=0 and width=200, a visible child spanning x=0–50, and a child spanning x=100–150 on a hidden layer. The exporter records box-content width 150 from both children and writes only the visible one. On reopen the measured width is 50, so the group shrinks to about 66.7 despite no SVG edits. The exported group should reopen at width 200.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: design
- cause: the before and after content bounds describe different sets of children
- confidence: sure

## Empty registry keys are written but dropped on reopen
- where: packages/svg/src/meta/sceneMetaFields.ts:74 (fieldsOf)
- scenario: Register a layout under the string key `""` and assign it to a container via the scene registry. fieldAttrs writes `wzs:layout=""`, then fieldsOf treats it as absent and the draft never resolves the layout by key. The same happens to a child-derived pose registered under `""`. Both fields should resolve by their written keys, as snapshot loading does.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: truthiness check on registry keys during import
- confidence: sure

## One valid zero-size page makes the entire saved page list disappear
- where: packages/svg/src/meta/sceneMetaPages.ts:46 (svgDocumentPages)
- scenario: Create a page run through core with an ordinary 200×100 page and a second page of width 0 and height 100. Core's page validation accepts both and SVG writes both. On reopen the zero width causes the reader to discard the entire list, including the ordinary page. Core and SVG should agree on which sizes can be saved and reopened.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/sceneMetaPages.test.ts
- size: function
- cause: SVG requires strictly positive size while core accepts zero
- confidence: sure

## Mirroring a cornered mark flattens its editable corners on SVG reopen
- where: packages/svg/src/meta/sceneMetaCorners.ts:83 (pathWithCorners)
- scenario: Save a solid-filled asymmetric cornered polygon with a horizontal reflection in its pose transform. Its outline goes through the reflection for SVG, but corner-anchors come from the authored path. The import only fits the unreflected anchors to the drawn bounds with positive axis scales and a translation. The comparison fails and the file reopens with flattened curves instead of the editable corners of the mirrored shape.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: design
- cause: authored anchor metadata lacks the frame carried by the drawing
- confidence: sure

## A background inside a page group is removed without restoring its color
- where: packages/svg/src/meta/sceneMetaPages.ts:98 (svgDocumentBackground)
- scenario: Open an SVG with a `wzs:role="page"` group whose first child is a blue path marked `wzs:role="background"`. The draft walk intentionally removes that child from the shapes, as covered by sceneMetaPages.test.ts, but svgDocumentBackground searches only top-level paths. WeaselDraw then uses DEFAULT_BG_COLOR and the blue background is lost. The background reader should recognize the same placement as the draft walk.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: background lookup and draft stripping traverse different levels
- confidence: sure

## A malformed tween replaces its visible fallback drawing with an empty live effect
- where: packages/svg/src/meta/sceneMetaEffect.ts:42 (effectOf)
- scenario: Import an SVG effect group with a visible fallback path, two existing source IDs, and `wzs:effect='{"kind":"tween"}'` missing the required steps field. The effect reader accepts it and live import discards the fallback child. tweenStations then computes zero steps and draws nothing. Unreadable effect settings should leave the drawn fallback in place.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: kind and source count are checked without checking effect parameters
- confidence: sure

## Merging cross-namespace metadata changes the order of independent buckets
- where: packages/svg/src/meta/mergeMeta.ts:40 (sequenceOf)
- scenario: Pass exportDocumentSvg a documentMeta bag with a cross-prefix x/y list and standalone z and t buckets inserted in that order. Set namespaces in the order x, y, t, z. Serializing the bag directly emits x/y, then t/z, in declaration order. Document export merges the built-in page metadata with the bag, and the synthesized cross-prefix list orders the added elements x/y, then z/t. The merge should preserve the added bag's serialization order.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvg.ts
- size: function
- cause: merge uses metadata object order where serialization uses namespace declaration order
- confidence: sure

## An empty boolean result loses the boolean node's ID and editable fields on reopen
- where: packages/svg/src/meta/booleanGroup.ts:56 (booleanGroupSvg)
- scenario: Save an intersection of two separated shapes after labeling and locking the intersection. The empty-result form contains only the operands wrapper. The export stamps the ID, label and lock only on a nonempty result leaf, and the importer builds a replacement leaf from the wrapper's paint alone. On reopen the intersection survives with its operands but loses the label, lock and source ID. The empty-result form needs to carry the same node metadata as the path form.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/unpack/draftLeaf.ts
- size: function
- cause: boolean node identity is carried only by an optional result path
- confidence: sure

## Files read

packages/svg/src/meta/booleanGroup.ts
packages/svg/src/meta/mergeMeta.ts
packages/svg/src/meta/metaXml.ts
packages/svg/src/meta/namespaceMeta.ts
packages/svg/src/meta/readMeta.ts
packages/svg/src/meta/sceneMeta.ts
packages/svg/src/meta/sceneMetaCorners.ts
packages/svg/src/meta/sceneMetaEffect.ts
packages/svg/src/meta/sceneMetaFields.ts
packages/svg/src/meta/sceneMetaNode.ts
packages/svg/src/meta/sceneMetaPages.ts

<!-- done: 12 findings, files read: 11 -->
