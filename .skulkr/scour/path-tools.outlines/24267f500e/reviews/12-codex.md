## Outline Stroke skips visible markers on an unpainted line
- where: packages/path-tools/src/outlines/outlineStroke.ts:64 (outlinedPaths)
- scenario: Import an SVG line with stroke="none" and an end marker whose arrowhead has its own solid fill. The renderer can draw that head without a line paint, and resolveStroke preserves the marker-bearing stroke, but outlinedPaths skips strokePartsOfLocal because the line paint is absent. Outline Stroke leaves the visible arrowhead live instead of converting it to a filled path.
- evidence: read
- severity: medium
- size: function
- cause: line paint gates all stroke parts
- confidence: sure

## Outline Stroke is enabled for stroked text that has no glyphs to outline
- where: packages/path-tools/src/outlines/outlineStroke.ts:80 (outlineStrokeDisabledReason)
- scenario: Select whitespace-only text with a visible stroke setting in the default scene adapter. The outline advertises a stroke, but its parts are empty. The count callback returns zero, and planOutlines still considers the node a replacement candidate and returns no disabled reason. Running the command returns no-stroke. The action should be disabled once the empty outline is known.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/replaceWithPaths.ts
- size: function
- cause: zero parts still qualify as a replacement
- confidence: sure

## An outline retry can convert text in a different document
- where: packages/path-tools/src/outlines/createOutlinesAction.tsx:35 (withOutlines)
- scenario: Invoke Create Outlines on text while its font is loading, then change the scene supplied to the mounted canvas. The default adapter uses live SceneLeafReads, so after loading, getNode and apply read the new scene. If both documents have a text node with the captured id, the command converts the new document's text. The retry should stay bound to the original scene or be discarded after the switch.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: function
- cause: retry captures ids but reads a live scene
- confidence: sure

## Outline Stroke drops the retained fill's per-anchor colors
- where: packages/path-tools/src/outlines/outlineStroke.ts:67 (outlinedPaths)
- scenario: Outline a stroked path with a solid base fill and per-anchor fill colors painted by the path renderer. The action retains the fill as a separate path with the same geometry but sends only fill and stroke in the part spec. The scene factory creates the fill child with carry=false, so it renders the base fill alone. The fill part should keep the original color array.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/createOutlines.ts, packages/path-tools/src/outlines/replaceWithPaths.ts, packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: design
- cause: paint spec omits per-anchor fill colors
- confidence: sure

## Knead removes varying stroke widths when it adds anchors
- where: packages/path-tools/src/knead/knead.ts:131 (strokeFrom.commit)
- scenario: Use Girth to vary the width along an open path, then Knead a long segment where the brush inserts intermediate anchors. Both the preview and commit use withPath without origins. Its anchor-count check discards the entire width array, so the stroke becomes uniform while being pushed. The retained anchors should keep their widths and the inserted anchors should get interpolated widths.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/kneadPath.ts
- size: design
- cause: brush refinement has no anchor provenance
- confidence: sure

## Joining an imported close-then-draw subpath leaves its reversed widths unswapped
- where: packages/path-tools/src/pathCommands/turnedOrigins.ts:26 (turnedOrigins)
- scenario: Import a path with a closed contour followed by a drawing command without a move, plus an explicit open subpath. Give the implicit open subpath asymmetric widths with Girth and Join so the implicit subpath is reversed. pathToAnchors counts the subpath opened after Z, while turnedOrigins advances its index only on M. Origins in the reversed subpath can keep left and right widths on the wrong sides, particularly where a coincident join removed the neighbor used to infer reversal.
- evidence: read
- severity: low
- size: line
- cause: implicit subpath openings omitted from origin indexing
- confidence: likely

## Join misaligns vertex paint after re-encoding implicit subpath starts
- where: packages/path-tools/src/pathCommands/cutJoin.ts:101 (planJoin)
- scenario: Join two selected paths, one imported with a drawing command immediately after Z and with per-anchor widths from Girth. pathToAnchors synthesizes a start anchor for the implicit subpath and anchorsToPath writes it as an explicit M in the joined input. joinedAnchorData concatenates arrays counted in the original command streams, which lack that M. From the inserted start onward the origins address the wrong width or color entries.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathCommands/joinAnchorData.ts
- size: function
- cause: paint arrays use pre-normalization anchor indices
- confidence: sure

## Creating an along effect accepts a spine that Set Path rejects
- where: packages/path-tools/src/pathEffects/actions.ts:86 (sourcesFor)
- scenario: Select a normal filled shape and a zero-length path such as M 10 10 L 10 10, then invoke Bend Along Path. readsAsSource accepts the path because it has an outline, but bendAlongPath returns null. Creation inserts an empty effect. Set Path rejects the same path through measuresAsPath, which tests its measured length.
- evidence: read
- severity: medium
- size: function
- cause: spine checked as a shape source
- confidence: sure

## Roughen can hide text whose effective runs contain only spaces
- where: packages/path-tools/src/pathEffects/readable.ts:7 (setsInk)
- scenario: A text node has text set to "Title" and a nonempty runs array whose only run contains spaces. The text layout uses the runs in preference to text, so the node produces no outline. setsInk also checks the unused "Title" value. Roughen accepts the node, hides it by default, and selects an effect with no geometry.
- evidence: read
- severity: low
- size: line
- cause: ink detection ignores run precedence
- confidence: sure

## Repeat Along shows Count 5 while drawing more than five copies
- where: packages/path-tools/src/pathEffects/params.ts:115 (EFFECT_DEFAULTS)
- scenario: Invoke Repeat Along Path with spacing of 10 and omit count for a 10-unit-wide shape on a 200-unit open spine. The effect leaves count unset, so the station generator fits ten copies. The selected effect's settings panel shows Count 5 from the form default. The default shown by the form should match the limit that the effect actually uses.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/effectForms.ts, packages/path-tools/src/pathEffects/settingsForm.ts
- size: design
- cause: an unset count has different meanings in the form and geometry
- confidence: sure

## Repeat Along loses infinite spacing after a JSON round trip
- where: packages/path-tools/src/pathEffects/params.ts:31 (spacingOf)
- scenario: Invoke Repeat Along Path with the supported spacing Infinity for one copy on a sufficiently long open spine. The effect stores Infinity in node data. JSON serialization turns it into null, and the repeat implementation treats null like zero spacing and produces the default five copies when the document is reopened. The saved form needs to preserve the single-copy spacing mode.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/pathEffects/effects.ts
- size: design
- cause: non-JSON sentinel stored in node data
- confidence: sure

## Join darkens uncolored anchors when their paint is used as a vertex color
- where: packages/path-tools/src/pathCommands/joinAnchorData.ts:81 (joinedAnchorData)
- scenario: Join two open paths with the same solid mid-gray stroke. Give the first a stroke vertex-color array with white at the join and leave the second without an array. joinedAnchorData writes the second path's mid-gray base into its new vertex colors, then keeps the first path's mid-gray base on the resulting stroke. The renderer multiplies the two, so the second path becomes darker despite the bases being identical. A white fallback would preserve the color for identical bases.
- evidence: read
- severity: medium
- size: function
- cause: absolute color used where the renderer expects a multiplier
- confidence: sure

## Outline Stroke flattens per-anchor stroke colors to the base paint
- where: packages/path-tools/src/outlines/outlineStroke.ts:70 (outlinedPaths)
- scenario: Outline an open path with a white base stroke and different vertex colors at its ends. The renderer interpolates those colors along the ribbon. The action makes the ribbon's geometry, then fills it with only the white base paint. The converted path should retain the colors along the ribbon.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/strokeRegion.ts, packages/path-tools/src/outlines/createOutlines.ts, packages/path-tools/src/outlines/replaceWithPaths.ts, packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: design
- cause: outlined ribbon carries geometry without its color samples
- confidence: sure

## Files read

packages/path-tools/src/icons.table.ts
packages/path-tools/src/index.ts
packages/path-tools/src/kitSettings.ts
packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/partPaint.ts
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/releaseCompound.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathCommands/turnedOrigins.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts
packages/path-tools/src/pathEffects/readable.ts

<!-- done: 13 findings, files read: 26 -->
