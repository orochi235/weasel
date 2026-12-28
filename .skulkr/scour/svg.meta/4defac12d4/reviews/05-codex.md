## Reusing a metadata element object drops distinct XML siblings
- where: packages/svg/src/meta/metaXml.ts:103 (metaElementsXml)
- scenario: Build an array of two repeated metadata tags using the same immutable `{ attrs: {} }` object in both array slots. Serialization emits one tag, although the array has two independently addressable elements. Reusing the object under different tag names can erase an entire tag name.
- evidence: read
- severity: medium
- size: function
- cause: deduplication by object identity instead of prefix, local name, and index
- confidence: sure

## Whitespace between metadata elements can disappear on export
- where: packages/svg/src/meta/readMeta.ts:44 (orderedContent)
- scenario: Parse declared metadata containing `<m:label><m:word>New</m:word> <m:word>York</m:word></m:label>`. With no explicit `xml:space`, the single space is discarded. A consumer reading the element's text content sees `NewYork` after reserialization instead of `New York`.
- evidence: read
- severity: low
- size: line
- cause: default XML whitespace mode is treated as permission to drop whitespace-only runs
- confidence: sure

## Metadata loses space preservation inherited from the SVG root
- where: packages/svg/src/meta/readMeta.ts:104 (collectDocumentMeta)
- scenario: Set `xml:space="preserve"` on the root SVG and put two metadata children separated by a space inside a declared metadata element. The collector uses the inherited setting to capture the space, but does not carry that setting on the root or materialize it on the metadata element. The serialized file changes the element's inherited whitespace mode. When read back by the same collector, it drops the intervening space.
- evidence: read
- severity: low
- fix: packages/svg/src/meta/readMeta.ts, packages/svg/src/meta/metaXml.ts
- size: function
- cause: inherited xml:space is consumed during parse without being preserved across export
- confidence: sure

## Reaching the metadata nesting limit discards later text at the allowed depth
- where: packages/svg/src/meta/readMeta.ts:170 (collectNamespacedElement)
- scenario: A declared metadata element at the deepest allowed level contains `before<m:nested/>after`. The warning says deeper content is dropped, but the loop breaks at the child. It drops `after` from the allowed parent and also drops `before` because it set the flag for retained children before checking the depth.
- evidence: read
- severity: low
- size: line
- cause: the depth check terminates the sibling walk and counts a rejected child as retained
- confidence: sure

## An empty boolean result loses the mark's label, lock, and source ID
- where: packages/svg/src/meta/booleanGroup.ts:56 (booleanGroupSvg)
- scenario: Intersect two nonoverlapping shapes, then name or lock the boolean result and export the document. The empty result has no self element, so `fromKit.ts` never runs the stamp callback that writes the ID and node fields. The wrapper contains only the hidden operands and the mark role. On reopen, `emptyResultOf` builds a mark without the authored fields or source ID.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/unpack/draftLeaf.ts
- size: function
- cause: metadata is attached only to the optional result geometry
- confidence: sure

## Mirrored cornered paths reopen with their corners flattened
- where: packages/svg/src/meta/sceneMetaCorners.ts:83 (pathWithCorners)
- scenario: Export an editable cornered polygon with an asymmetric corner pattern and a horizontal mirror in its pose. The anchors attribute comes from the authored path and the rendered path comes through the mirror. The reader tries only a positive axis-aligned fit between the bounds. It rejects the mismatched expanded points and returns a path without editable corners.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/meta/sceneMetaCorners.ts
- size: design
- cause: metadata anchors and drawn geometry use different frames with no stored mapping
- confidence: sure

## Exporting a group with a child on a hidden layer can change its saved box
- where: packages/svg/src/meta/sceneMetaFields.ts:137 (groupPoseOf)
- scenario: Give an upright unpainted group a custom 200-unit box and two children whose boxes together span 200 units. Hide the layer of the far child, leaving a 100-unit visible child, then export and reopen. If the authored group box differs from the full child union, the writer records that full 200-unit span as `box-content`. The reader compares it to the exported 100-unit span and halves the authored group width, even though the SVG was never resized.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/meta/sceneMetaFields.ts
- size: function
- cause: the export and import compute the reference bounds from different child sets
- confidence: sure

## Page metadata can duplicate an existing geometry ID
- where: packages/svg/src/meta/sceneMetaPages.ts:18 (pageElements)
- scenario: Call `createPageRun` with a page ID already held by a visible shape. Core allocates a different page node ID while preserving the logical page ID. Export writes the logical ID as the unqualified `id` on `wzs:page` and stamps the shape with the same `id`. The metadata is emitted before geometry, so a DOM ID lookup for the shape can return its page descriptor instead.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/sceneMetaPages.ts
- size: function
- cause: the logical page ID shares the SVG element ID namespace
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

<!-- done: 8 findings, files read: 11 -->
