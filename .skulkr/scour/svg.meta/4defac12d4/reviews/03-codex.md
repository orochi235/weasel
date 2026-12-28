## Sharing a metadata value drops distinct XML siblings
- where: packages/svg/src/meta/metaXml.ts:105 (metaElementsXml)
- scenario: Reuse one metadata value such as { attrs: { enabled: 'true' } } under both the title and subtitle keys of a declared bucket. Serialization emits only the first tag. Both distinct element slots should be written, with deduplication applying to repeated references to a slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deduplication by value identity
- confidence: sure

## Merging a cross-prefix list can reorder the other input's existing elements
- where: packages/svg/src/meta/mergeMeta.ts:40 (sequenceOf)
- scenario: Export metadata whose independent buckets are inserted as b then a, with namespace declarations ordered a then b. Its existing output has a before b. Merge it with a parsed cross-prefix list in c and d. The merge changes the existing order to b before a because it enumerates the bag before creating the explicit list. Adding the new list should preserve the order in which the original elements were written.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvg.ts
- size: function
- cause: bucket insertion order used in place of declaration order
- confidence: sure

## Mixed metadata drops nonbreaking spaces between child elements
- where: packages/svg/src/meta/readMeta.ts:44 (orderedContent)
- scenario: Parse and serialize declared metadata containing <m:label><m:word>10</m:word>&#160;<m:word>kg</m:word></m:label>. The nonbreaking space disappears because JavaScript trim treats it as whitespace, so the children serialize adjacently. XML treats the nonbreaking space as character data and the label should retain it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: JavaScript whitespace test used for XML layout whitespace
- confidence: sure

## Explicitly preserved metadata text disappears when its only child is filtered out
- where: packages/svg/src/meta/readMeta.ts:182 (collectNamespacedElement)
- scenario: Parse <m:separator xml:space="preserve"> <u:marker/> </m:separator> with m configured and u unconfigured. The u element is filtered as intended, but the two remaining spaces are also discarded despite the explicit preserve directive.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text-only fallback ignores effective xml:space
- confidence: sure

## Empty boolean results lose the node's identity and fields
- where: packages/svg/src/meta/booleanGroup.ts:42 (asBooleanLeaf)
- scenario: Save a named, locked intersection of two disjoint rectangles. Clearing its path causes the normal leaf writer to return null, so the leaf stamp never writes the boolean node's id, label or lock. The hidden operands reopen under a synthetic leaf with none of those fields. The editable boolean should retain its identity and fields regardless of whether it currently draws a path.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/unpack/draftLeaf.ts
- size: function
- cause: boolean identity stored only on its optional visible result
- confidence: sure

## A parent group's saved box can change when an inner group's children overflow it
- where: packages/svg/src/meta/sceneMetaFields.ts:122 (groupBoxAttrs)
- scenario: Save an undrawn parent with a 150-unit-wide authored box containing a painted, unclipped group of width 100 whose artwork reaches to width 200 from the same origin. Export stores 100 as the reference content width using the inner group's pose. Reopening derives a 200-unit content width from the union of the inner painted box and its artwork, so groupPoseOf wrongly treats the unchanged file as a 2x stretch and restores the parent at width 300.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: exporter and importer measure different content bounds
- confidence: sure

## A registered empty layout or pose key disappears on SVG reopen
- where: packages/svg/src/meta/sceneMetaFields.ts:74 (fieldsOf)
- scenario: Register a layout or child-derived pose under the empty string and save a node using it. The exporter resolves and writes that registry key, but the importer treats the empty attribute as absent. Core snapshots and the SVG draft resolver accept the key, so SVG reopen should resolve it too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness used to test attribute presence
- confidence: sure

## Malformed known effects replace the SVG drawing with an empty live effect
- where: packages/svg/src/meta/sceneMetaEffect.ts:42 (effectOf)
- scenario: Open a saved tween whose effect JSON still has kind "tween" but has lost its required steps field, with both source ids present and live path effects registered. The recognizer accepts the record, draft conversion replaces the fallback paths with a live tween, and the tween's step calculation produces no steps. A malformed effect should reopen as the paths the group already contains.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effect kind and source count validated without effect parameters
- confidence: sure

## One zero-size page makes SVG reopen discard every page
- where: packages/svg/src/meta/sceneMetaPages.ts:33 (isPageSide)
- scenario: Use the core page API to create a normal page and a second page with width zero and height 100. Core's documented page validator allows nonnegative dimensions and SVG writes both page records. svgDocumentPages rejects the entire list on the second width, so reopening also loses the normal page. The SVG reader should accept the same dimensions as the scene.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: SVG and scene page validation disagree on zero
- confidence: sure

## Mirroring a cornered polygon makes its corners uneditable after reopen
- where: packages/svg/src/meta/sceneMetaCorners.ts:83 (pathWithCorners)
- scenario: Save a solid-filled asymmetric polygon with one rounded corner after mirroring it horizontally using a pose transform. The leaf writer bakes that mirror into the path and the corner attributes still contain its original anchors. The reader only tries an axis-aligned fit between positive bounding-box dimensions, so it cannot match the reflected command coordinates and falls back to the expanded path. The mirrored corner should remain editable.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: corner metadata and drawing use different coordinate frames
- confidence: sure

## An empty clipped group disappears on SVG reopen
- where: packages/svg/src/meta/sceneMetaFields.ts:124 (groupBoxAttrs)
- scenario: Save an upright group with an authored box, outline clipping, no box paint, and no children, such as a clipping group after deleting its last child. The writer suppresses box metadata because the group clips. On reopen visitGroup needs child bounds before it considers the clip as its box, so it drops the empty group. The saved group should keep its authored box and clip.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: exporter assumes a clip alone is sufficient to restore the box
- confidence: sure

## Namespace aliases can make metadata attributes invalidate the whole SVG
- where: packages/svg/src/meta/metaXml.ts:77 (metaAttrList)
- scenario: Serialize a metadata bag with a:status and b:status, where a and b are two declared aliases for the same application URI. Both attributes are emitted on the same element even though XML requires unique expanded attribute names, so parseSvg rejects the entire file. Serialization needs to resolve or reject that conflict before emitting XML.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attribute uniqueness checked by prefix spelling instead of namespace URI
- confidence: sure

## Inherited xml:space is lost across consecutive metadata round trips
- where: packages/svg/src/meta/readMeta.ts:104 (collectDocumentMeta)
- scenario: Put xml:space="preserve" on the SVG root and add a declared m:label containing two m:word children separated by one space. Use the usual parse and serialize options declaring m. The first export retains the space via the recorded content list but drops the inherited directive on the root. Parsing and exporting that result then drops the separator. The inherited preserve behavior should travel with the metadata.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/metaXml.ts
- size: function
- cause: effective whitespace policy is used while reading but never carried to the output
- confidence: sure

## Reopening a cornered path can undo a small edit to its drawn geometry
- where: packages/svg/src/meta/sceneMetaCorners.ts:51 (close)
- scenario: In a 1,000-unit-wide SVG path with editable corners, move an interior anchor by half a unit in an external editor while preserving the outer bounds and corner attributes. The comparison allows up to one unit of coordinate error, so the unchanged anchor data replaces the edited path and the adjustment disappears. A geometry edit larger than path serialization rounding should retain the edited drawing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale-corner tolerance scales with full drawing size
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

<!-- done: 14 findings, files read: 11 -->
