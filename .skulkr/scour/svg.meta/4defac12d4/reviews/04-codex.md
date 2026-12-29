## The same metadata value cannot be written in two sibling slots
- where: packages/svg/src/meta/metaXml.ts:105 (metaElementsXml)
- scenario: Pass document metadata with `const item = { attrs: { value: 'yes' } }` and `m: { elements: { item: [item, item] } }` to serializeSvg with m declared. The serializer emits one sibling because both slots share an object. The two array indices name separate siblings, just as they would if their values had been allocated separately.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deduplication by object identity instead of element slot
- confidence: sure

## Adding metadata can reorder existing elements in other namespaces
- where: packages/svg/src/meta/mergeMeta.ts:40 (sequenceOf)
- scenario: Export a paged document with namespaces declared in a, b, c, d order and supplied documentMeta containing ordinary b and a buckets inserted in that order, plus an interleaved c/d list. Serializing that supplied bag by itself writes c/d, then a and b. The document export merges in the pages, flattens the supplied bag in object insertion order and writes c/d, then b and a.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvg.ts
- size: function
- cause: merge and serializer use different namespace iteration orders
- confidence: sure

## A nonbreaking space between metadata children disappears
- where: packages/svg/src/meta/readMeta.ts:44 (orderedContent)
- scenario: Parse `<m:label><m:word>Jean</m:word>&#160;<m:word>Luc</m:word></m:label>` in a declared metadata namespace. JavaScript trim treats the nonbreaking space as whitespace, so the children are reserialized adjacent. U+00A0 is text in XML and should survive even without xml:space="preserve".
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: JavaScript trim used to classify XML whitespace
- confidence: sure

## Whitespace marked preserve disappears when the only child is filtered out
- where: packages/svg/src/meta/readMeta.ts:182 (collectNamespacedElement)
- scenario: Parse `<m:label xml:space="preserve"> <other:hint/> </m:label>` with m configured and other declared in the XML only. Filtering the hint is expected. Both spaces are also lost because the text-only branch trims when any element was seen, even under preserve.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: text-only fallback ignores the active whitespace policy
- confidence: sure

## Metadata can lose inherited preserved spaces on the second round trip
- where: packages/svg/src/meta/readMeta.ts:109 (collectDocumentMeta)
- scenario: Parse a root with `xml:space="preserve"` and `<m:label><m:word>A</m:word> <m:word>B</m:word></m:label>`, configuring only m. The first parse retains the space using the root attribute, but the root metadata collector omits that attribute and serialization drops it. The next parse drops the separator. Preserve the effective policy alongside the captured content so it stays intact across saves.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/metaXml.ts
- size: design
- cause: inherited whitespace policy is used but not represented at the metadata boundary
- confidence: sure

## The metadata depth limit also drops following sibling text
- where: packages/svg/src/meta/readMeta.ts:172 (collectNamespacedElement)
- scenario: At the last allowed metadata level, give an element content `Before<m:tooDeep/>after`. The reader warns and returns only `Before`. The limit should discard the deeper subtree and keep the following text at the permitted depth.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: depth rejection breaks the containing sibling loop
- confidence: sure

## Namespace aliases can create duplicate XML attributes
- where: packages/svg/src/meta/metaXml.ts:78 (metaAttrList)
- scenario: Serialize composed document metadata with `namespaces: { a: 'urn:app', b: 'urn:app' }` and a `version` attribute in each bucket. The writer emits both `a:version` and `b:version` on the root. They have the same expanded name, so the resulting SVG fails XML namespace parsing. Nested metadata attributes can hit the same collision at line 21.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: attribute names are compared by prefix spelling instead of namespace URI
- confidence: sure

## Metadata element IDs escape the SVG ID scoping option
- where: packages/svg/src/meta/metaXml.ts:21 (namespacedElementXml)
- scenario: Inline two copies of a document with `idPrefix` values `left-` and `right-`, using the documented option to keep each document's IDs separate. If the document has a metadata element with `id="record"`, both output fragments still contain that exact ID. The scope needs to reach metadata IDs and their reservation path as well.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/text/serializeText.ts
- size: design
- cause: namespace serialization has no access to the document ID scope
- confidence: sure

## A page's logical ID can collide with a content element's SVG ID
- where: packages/svg/src/meta/sceneMetaPages.ts:18 (pageElements)
- scenario: Create a mark with ID `cover` before creating a page with logical ID `cover`. Core's freePageId allocates another node ID for the page, so this is a valid scene. SVG export assigns `id="cover"` both to the metadata page entry and to the mark. The duplicate breaks document ID uniqueness and an ID lookup can resolve the metadata entry instead of the shape.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: logical page keys occupy the same XML ID space as content
- confidence: sure

## An empty clipped group disappears on reopen
- where: packages/svg/src/meta/sceneMetaFields.ts:124 (groupBoxAttrs)
- scenario: Export an upright empty group with `clip: 'outline'`, no painted background, and a 100 by 50 pose, as can occur after deleting its last child. The clip makes the exporter omit the box metadata. On reopen visitGroup has no child bounds, does not use the clip pose for the empty group, and removes its draft. The exported group should retain a usable pose when it has no children.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: a clip is treated as sufficient to recover an empty group's pose, but only used with child bounds
- confidence: sure

## Rotating a saved group in an SVG editor does not rotate its stored box
- where: packages/svg/src/meta/sceneMetaFields.ts:135 (groupPoseOf)
- scenario: Put a 20 by 10 child at (10,10) in a 100 by 50 group whose box starts at (0,0). Export and then give that SVG group a 90-degree rotation. The reader sees the child's 10 by 20 AABB and infers scale factors 0.5 and 2, restoring an upright 50 by 100 group box. It should carry the original group box through the same rotation as its child.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parse.ts, packages/svg/src/unpack/draftWalk.ts
- size: design
- cause: group placement is reconstructed from extent ratios without the element transform
- confidence: sure

## Editable corners are lost when a reflected shape is exported
- where: packages/svg/src/meta/sceneMetaCorners.ts:83 (pathWithCorners)
- scenario: Horizontally mirror a filled asymmetric polygon with an editable corner and export the document. The solid-filled path is baked through the pose matrix, while corner-anchors still describe the unreflected polygon. Reopen fits those anchors using positive AABB ratios, fails the draw comparison, and leaves a flattened curve without editable corners.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/kitLeaf.ts
- size: design
- cause: corner metadata and drawn geometry can be written in different frames
- confidence: sure

## An incomplete effect payload replaces the visible SVG fallback
- where: packages/svg/src/meta/sceneMetaEffect.ts:42 (effectOf)
- scenario: Open an SVG with a roughen effect group, a resolvable source id, and an effect payload of `{"kind":"roughen"}` after the size field has been lost. In a scene with path effects registered, the importer accepts it as live and discards the group's saved paths. roughenPath receives no size and returns the unroughened source. A payload missing a required field should leave the file's drawn representation in place.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: validation checks the discriminator and source count only
- confidence: sure

## An empty boolean result loses the mark's identity and edit fields
- where: packages/svg/src/meta/booleanGroup.ts:56 (booleanGroupSvg)
- scenario: Save a named, locked intersection of two disjoint shapes. The boolean SVG uses only the hidden operands wrapper when there is no result path. The normal stamp carrying the mark id, name and lock had no leaf to attach to. Import rebuilds a boolean mark, but it is unlocked and unnamed and other effects cannot resolve it by its original SVG id.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/unpack/draftWalk.ts, packages/svg/src/unpack/draftLeaf.ts
- size: design
- cause: the boolean envelope has no metadata carrier for an absent result leaf
- confidence: sure

## An omitted annotation can shrink the saved group box
- where: packages/svg/src/meta/sceneMetaFields.ts:123 (groupBoxAttrs)
- scenario: Save an unpainted 100 by 100 group containing a visible 20 by 20 shape and an annotation child covering the 100 by 100 box. The box metadata is omitted because the union of all scene children matches the group. The SVG walk omits the annotation, so reopening infers a 20 by 20 group. The optimization needs to compare against what the file will actually hold.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: design
- cause: box elision uses the authored child set instead of the exported child set
- confidence: sure

## A page background can be consumed as metadata without its color being recovered
- where: packages/svg/src/meta/sceneMetaPages.ts:98 (svgDocumentBackground)
- scenario: Open a file with a solid path marked `wzs:role="background"` directly inside a `wzs:role="page"` group, as in sceneMetaPages.test.ts. The draft walk removes the path as a background, but svgDocumentBackground only searches the top-level nodes and returns undefined. A caller reopening both drafts and background loses the color.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: background recovery and background filtering search different levels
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

<!-- done: 16 findings, files read: 11 -->
