## Reusing a metadata element object drops sibling occurrences
- where: packages/svg/src/meta/metaXml.ts:105 (metaElementsXml)
- scenario: A serializeSvg caller builds a documentMeta bucket with elements { item: [entry, entry] } to emit two identical siblings. The second array position is suppressed by the identity set, including when content explicitly references both positions. Each position should produce a sibling, while multiple references to the same position should still write it once.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: object identity used as occurrence identity
- confidence: sure

## Metadata child collection discards nonbreaking spaces between inline elements
- where: packages/svg/src/meta/readMeta.ts:44 (orderedContent)
- scenario: With the metadata namespace declared, parse a label containing `<m:word>Hello</m:word>&#160;<m:word>world</m:word>`. JavaScript trim classifies U+00A0 as whitespace and the two children have the same name, so no ordered content is captured and export omits the separator. U+00A0 is character data outside XML's whitespace set.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: JavaScript whitespace used for XML text
- confidence: sure

## Dropping an undeclared child also drops explicitly preserved whitespace
- where: packages/svg/src/meta/readMeta.ts:182 (collectNamespacedElement)
- scenario: Parse `<m:label xml:space="preserve"> <other:item/> </m:label>` with m configured and other unconfigured. The child is correctly omitted, but hadElement makes the remaining two spaces fail the text check. Export should keep those two spaces in m:label.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: preserveSpace ignored in text-only fallback
- confidence: sure

## An empty boolean result loses its id and scene fields
- where: packages/svg/src/meta/booleanGroup.ts:56 (booleanGroupSvg)
- scenario: Export an intersection of disjoint rectangles whose boolean mark has a label, is locked, or is referenced by another node. The empty result is represented by a wrapper containing only the operands. Since there is no result leaf to stamp, neither the mark's id nor its fields are serialized. Import recreates the boolean operation but reads a synthetic leaf without those fields or the source id.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/unpack/draftLeaf.ts
- size: function
- cause: identity and scene fields ride only on the optional result leaf
- confidence: sure

## Cross-prefix merging changes an input's existing serialization order
- where: packages/svg/src/meta/mergeMeta.ts:40 (sequenceOf)
- scenario: Declare namespaces in the order b, a, c, d. The first bag has plain buckets inserted as a, b, so exported alone it writes b then a. Merge it with an added bag containing an explicit c:d cross-prefix sequence. The merged list writes a then b then the added sequence because sequenceOf walks the bag's key order. The existing b then a sequence should survive.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/metaXml.ts, packages/svg/src/export/documentSvg.ts
- size: function
- cause: merge and serializer use different bucket orders
- confidence: sure

## An excluded child shifts or shrinks its saved group's box
- where: packages/svg/src/meta/sceneMetaFields.ts:122 (groupBoxAttrs)
- scenario: Export an unpainted group with an authored width of 200 and direct children spanning x=10–30 on a visible layer and x=90–110 on a hidden layer. The box metadata records a 100-unit content width but only the 20-unit child is serialized. On reopening groupPoseOf treats that difference as an external scale and reduces the group width to 40. The authored box should survive an unchanged file.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: content baseline includes children excluded from export
- confidence: sure

## Imported detached copies resize their original group's box
- where: packages/svg/src/meta/sceneMetaFields.ts:136 (groupPoseOf)
- scenario: Export an unpainted group with width 100 and one 20-unit child, with copiesFromPose translating its content by 100 units. The saved box-content baseline spans 20 units, while import sees both the original and the detached copy and measures 120 units. The group becomes 600 units wide on an unchanged file. Detaching the copy should preserve the original group's authored box.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: copy geometry is absent from the reference bounds
- confidence: sure

## Empty registry keys are written but ignored on import
- where: packages/svg/src/meta/sceneMetaFields.ts:74 (fieldsOf)
- scenario: Register a container layout under the string key "" and assign its function or layout object to a group. fieldAttrs emits wzs:layout="" and the loss check considers it registered. fieldsOf drops the attribute, so the layout stops running after import even with the same registry. The same mismatch applies to a child-derived pose registered under "".
- evidence: read
- severity: low
- fix: —
- size: line
- cause: truthiness check for a present registry key
- confidence: sure

## One collapsed page makes the reader discard every page
- where: packages/svg/src/meta/sceneMetaPages.ts:33 (isPageSide)
- scenario: createPageRun accepts a zero-width page next to a normal page. Export writes both page records, but svgDocumentPages rejects the complete list when it reaches the zero-width record. Reopening should preserve the page definitions accepted and emitted by the engine.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: SVG page validation is stricter than the scene's
- confidence: sure

## A hidden background still becomes the reopened document color
- where: packages/svg/src/meta/sceneMetaPages.ts:98 (svgDocumentBackground)
- scenario: Hide the background path in an exported SVG using display="none" and reopen it with hidden nodes preserved. The parsed path has hidden=true, but svgDocumentBackground returns its fill and reopening paints that color again. A hidden background should contribute no color, and should not take precedence over a later visible background.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: background lookup ignores visibility
- confidence: sure

## Incomplete path effect metadata replaces the SVG fallback drawing
- where: packages/svg/src/meta/sceneMetaEffect.ts:41 (effectOf)
- scenario: An SVG group has its expanded zigzag geometry, a valid source id, and wzs:effect containing {"kind":"zigzag"} with the required size omitted. The kind and source count checks pass, so import replaces the drawn fallback with a live effect. zigzagPath receives undefined for size and returns the source unchanged, erasing the drawn zigzag. A payload missing a required parameter should leave the fallback paths in place.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: only effect kind and source count are validated
- confidence: sure

## Corner metadata overwrites small edits to large paths
- where: packages/svg/src/meta/sceneMetaCorners.ts:51 (close)
- scenario: Export a 1000-unit-wide outline with a rounded corner. In another editor, move a corner curve's internal control point by 0.5 units without changing the outer bounds, leaving the weasel metadata intact. The coordinate comparison permits up to 1 unit of difference, so import restores the old corner and undoes the visible SVG edit. Six-decimal SVG serialization does not require a tolerance this large at that size.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: geometry-match tolerance scales with the entire outline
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
