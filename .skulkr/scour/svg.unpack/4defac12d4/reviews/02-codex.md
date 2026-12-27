## A clip on a boolean mark's outer group disappears during unpacking
- where: packages/svg/src/unpack/draftWalk.ts:51 (clippedMark)
- scenario: Import a group with a clip, a result path, and a boolean operands group as its second child. The wrapper rewrite is bypassed for boolean operands, then visitMark reads the operands group's clip only. The result and operands lose the outer clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boolean marks bypass the clipping wrapper
- confidence: sure

## A clip-dependent mark claim is reversed after the clip is moved
- where: packages/svg/src/unpack/draftWalk.ts:52 (clippedMark)
- scenario: Pass `mark: (g) => Boolean(g.clip)` with a clipped group containing a leaf followed by a children group. The predicate claims the original, then rejects the copy after unpack moves its clip onto a wrapper. The claimed mark is imported as an ordinary group.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mark claim is recomputed after rewriting the source
- confidence: sure

## An animated group opacity leaves its reconstructed background and border frozen
- where: packages/svg/src/unpack/draftWalk.ts:122 (visitGroup)
- scenario: Add an opacity animation to the outer group of an exported painted group with a visible background and a child path. The child receives a fade record and changes opacity, but the reconstructed background and border retain their initial opacity throughout playback.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftFades.ts, packages/svg/src/unpack/unpack.ts, packages/svg/src/binder/smilBinder.ts, packages/svg/src/binder/smilFades.ts
- size: design
- cause: animated fade data is emitted for leaves only
- confidence: sure

## Flattening a mark's children group can revive a disabled stroke
- where: packages/svg/src/unpack/draftTakes.ts:35 (takesThrough)
- scenario: Import a marked outer group with a red stroke, a first path inheriting it, then an inner group with stroke="none" containing a second path. The parser represents the inner group's disabled stroke as absent and marks the second path as inheriting it. Flattening interprets that absence as passing through red, so the second path gains a stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/groupPaint.ts
- size: function
- cause: an explicit stroke reset is indistinguishable from an unset field
- confidence: sure

## Fit-clamping treats non-scaling strokes as though the canvas were at 100% zoom
- where: packages/svg/src/unpack/draftBounds.ts:41 (drawnDraftBounds)
- scenario: Drop a large non-scaling-stroked rectangle on a canvas zoomed out to 25%. Bounds measurement treats a 20 CSS px stroke as 20 world units even though it occupies 80 world units. Placement then scales the measured stroke extent along with the geometry, while the inserted stroke stays 20 CSS px. Drawn content can exceed the 90% fit limit.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: design
- cause: viewport scale is absent from measurement and fixed-pixel extent is scaled with geometry
- confidence: sure

## Framed text edge and shadow stay opaque when the entire group fades
- where: packages/svg/src/unpack/draftWalk.ts:145 (visitFramedText)
- scenario: Put opacity="0" on a recognized exported framed text group with an edge and a shadow. Its text and background fade to zero, but reconstructed edge and shadow data keep their full strength. The original SVG draws nothing from that group.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftSceneMeta.ts, packages/svg/src/binder/smilFades.ts
- size: function
- cause: frame decorations bypass the group opacity factor
- confidence: sure

## A hidden mark element hides siblings that SVG still draws
- where: packages/svg/src/unpack/draftWalk.ts:159 (visitMark)
- scenario: Open a visible marked group whose first path has display="none" and whose second element is a group containing a visible path. With keepHidden enabled, the first path becomes a hidden mark and the visible sibling is reparented under it. The scene then hides the sibling along with the mark.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element hiding becomes subtree hiding after reparenting
- confidence: sure

## Dropping an exported page removes its clip before fitting
- where: packages/svg/src/unpack/draftWalk.ts:127 (visitPage)
- scenario: Drop a document SVG whose page clip cuts off a large shape extending past the page. The file import flattens the page group and inserts its children as ordinary content. The off-page geometry becomes visible and participates in fit, although the dropped SVG clips it out.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts, packages/svg/src/unpack/unpack.ts
- size: design
- cause: standalone ingestion uses the page-flattening path intended for page assignment
- confidence: sure

## A file containing only multiple empty effects inserts an empty container
- where: packages/svg/src/unpack/unpackFiles.ts:89 (unpackSvgFiles)
- scenario: Drop an SVG containing two empty named path effect groups into a scene without their registered derivations. Both are retained as drafts, so they get a wrapper. Spec creation drops both effects but retains the wrapper, bypassing the check for no drawable nodes and adding an empty undo step.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapping precedes effect fallback pruning
- confidence: sure

## Shapes with neither fill nor stroke can shrink and displace visible imports
- where: packages/svg/src/unpack/draftBounds.ts:41 (drawnDraftBounds)
- scenario: Drop an SVG with a visible 20-unit rectangle and a distant rectangle with fill="none" and no stroke. The latter's path painter still reports its pose box to the generic bounds reader, so fit and centering account for the invisible rectangle even though the file has visible content elsewhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic geometric bounds count unpainted marks
- confidence: sure

## A generic UTF-16 MIME charset breaks big-endian SVG files
- where: packages/svg/src/unpack/fileText.ts:24 (encodingOf)
- scenario: Read a File with type image/svg+xml; charset=utf-16 whose bytes begin with a big-endian UTF-16 BOM. TextDecoder normalizes the generic label to utf-16le, so choosing it ahead of the detected byte order decodes the markup incorrectly and import fails. The generic UTF-16 label leaves byte order to the BOM.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generic UTF-16 is treated as an explicit little-endian charset
- confidence: sure

## Reopening a live path effect drops its declared minimum size
- where: packages/svg/src/unpack/draftSpecs.ts:79 (svgDraftSpecs)
- scenario: Reopen a document SVG containing a live path effect with valid sources and a wzs:min-size value on its group. Draft creation retains the minimum and fallback specs keep it, but the live spec copies only the label from group data. The resulting node loses its resize floor when the derivation is available.
- evidence: read
- severity: low
- fix:
- size: line
- cause: live effects rebuild data with only the label carried forward
- confidence: sure

## Files read

packages/svg/src/unpack/draftBounds.ts
packages/svg/src/unpack/draftFades.ts
packages/svg/src/unpack/draftLeaf.ts
packages/svg/src/unpack/draftPaint.ts
packages/svg/src/unpack/draftPose.ts
packages/svg/src/unpack/draftSceneMeta.ts
packages/svg/src/unpack/draftSpecs.ts
packages/svg/src/unpack/draftTakes.ts
packages/svg/src/unpack/draftWalk.ts
packages/svg/src/unpack/fileText.ts
packages/svg/src/unpack/unpack.ts
packages/svg/src/unpack/unpackFiles.ts

<!-- done: 11 findings, files read: 12 -->
