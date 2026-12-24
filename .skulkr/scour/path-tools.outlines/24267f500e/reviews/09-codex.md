## Knead converts text that only the destination of a dab reaches
- where: packages/path-tools/src/knead/knead.ts:114 (strokeFrom)
- scenario: Drag from outside a text node's brush reach to a position where the destination brush overlaps its glyphs but the starting brush does not. The text is replaced with paths, but kneadPath uses only the starting brush to move points. Release without another move and the glyphs stay in place while the text loses editability.
- evidence: read
- severity: medium
- size: function
- cause: conversion and deformation use different brush footprints
- confidence: sure

## Knead silently leaves text untouched when the last dab starts its font load
- where: packages/path-tools/src/knead/knead.ts:131 (strokeFrom)
- scenario: Brush over text whose outline has not been loaded and release before it loads. outlineSession queues the text for a future convert call, but the final commit neither waits nor calls drop to report that the text could not be converted in time.
- evidence: read
- severity: medium
- size: function
- cause: commit ignores conversions still waiting on fonts
- confidence: sure

## Outline Stroke loses the rectangle-specific stroke geometry after rotation
- where: packages/path-tools/src/outlines/outlineStroke.ts:68 (applyOutlineStroke)
- scenario: Outline an outer-aligned dashed rectangle after rotating it. The world path is already a polygon, and inverse-transforming it cannot recover the rectangle. strokeToPath produces the alignment by clipping a wider centered ribbon along the original contour, while the renderer uses the shifted rectangle, which changes where the dashes land.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/createOutlines.ts, packages/path-tools/src/outlines/sceneOutlinesAdapter.ts, packages/editing/src/deps/sceneLeaves.ts
- size: design
- cause: world-space adapter discards source path kind
- confidence: sure

## Replacing outlined text also removes live effects that read it
- where: packages/path-tools/src/outlines/replaceWithPaths.ts:33 (replaceWithPaths)
- scenario: Create a live effect using text as a source and then convert the text to outlines. Removing the source also removes its dependent effect through the scene's removal closure. The replacement inserts only the text's paths and the live effect disappears. A locked dependent instead blocks removal, even though the selected source itself is unlocked.
- evidence: read
- severity: medium
- size: design
- cause: source replacement ignores dependent nodes
- confidence: sure

## Cut at Crossings can attempt to delete a selected path already removed by the same cut
- where: packages/path-tools/src/pathCommands/cutJoin.ts:64 (snipAtCrossingsAction)
- scenario: Cut two crossing selected paths when the one in the higher slot also parents the other. Both enter the cut plan. Deleting the upper path removes its child, and the later delete op still addresses that child. The pieces copied from the child also retain the removed parent ID.
- evidence: read
- severity: medium
- size: design
- cause: replacement plan assumes independent leaves
- confidence: likely

## Cut pieces can inherit widths and colors from the wrong subpath
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:50 (nearestOnOneSubpath)
- scenario: Cut two coincident subpaths of a compound path with distinct per-anchor widths or colors using a crossing line. Each piece's anchors have identical distance to both source subpaths. Both pieces pick the first subpath and the second loses its own widths and colors.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/cutJoin.ts, packages/geom/src
- size: design
- cause: geometric proximity used in place of source provenance
- confidence: sure

## Release Compound Path enables for a single contour following an initial close
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:48 (isCompound)
- scenario: Select an imported path with a leading close followed by one contour, such as SVG d data Z M 10 10 L 30 10 L 30 30 Z. The command enables at the move past index zero. splitSubpaths skips the initial close and returns only one piece, so invoking the enabled command does nothing.
- evidence: read
- severity: low
- size: function
- cause: predicate counts command position instead of emitted contours
- confidence: likely

## Bend Along Path and Repeat Along Path accept text as a spine
- where: packages/path-tools/src/pathEffects/actions.ts:77 (sourcesFor)
- scenario: Select a shape followed by an empty text mark and invoke Bend Along Path or Repeat Along Path. Any pair of marks passes enablement and the action inserts and selects an effect even when the second mark has no spine geometry to place anything along.
- evidence: read
- severity: medium
- size: function
- cause: operand validation checks node kind alone
- confidence: likely

## Expanding a path effect removes unselected effects that read it
- where: packages/path-tools/src/pathEffects/actions.ts:286 (expandOps)
- scenario: Roughen a shape and then repeat the Roughen result along a path. Select only the Roughen result and expand it. Its delete cascades to the Repeat effect. Only selected effects receive expanded copies, so the Repeat effect disappears even though it was outside the selection.
- evidence: read
- severity: medium
- size: design
- cause: replacement ignores unselected downstream effects
- confidence: sure

## Editing a path effect can target locked nodes by ID
- where: packages/path-tools/src/pathEffects/actions.ts:39 (selectedEffects)
- scenario: Open a path effect's settings, lock the effect, and invoke editPathEffect with its explicit ID from the settings form. Both enablement and execution still accept that ID and issue a setData op. The locked effect should be ineligible for edits.
- evidence: read
- severity: medium
- size: function
- cause: explicit target lookup omits lock eligibility
- confidence: likely

## Files read

packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/releaseCompound.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathCommands/turnedOrigins.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 10 findings, files read: 22 -->
