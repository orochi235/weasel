## Cut at Crossings deletes the cut path’s children
- where: packages/path-tools/src/pathCommands/cutJoin.ts:64 (snipAtCrossingsAction)
- scenario: Cut a stroked path that has a child annotation at its intersection with another path. The delete removes the annotation with the original, and the inserts recreate only the cut pieces. Release Compound Path already lifts children so they survive the analogous split.
- evidence: read
- severity: medium
- size: function
- cause: source deletion without lifting children
- confidence: sure

## Join deletes the second path’s children
- where: packages/path-tools/src/pathCommands/cutJoin.ts:150 (createJoinPathsAction)
- scenario: Join two open paths with a child annotation attached to the second one. The geometry moves onto the first path, and the second path’s delete removes the annotation. The child should survive the geometry join.
- evidence: read
- severity: medium
- size: function
- cause: source deletion without preserving children
- confidence: sure

## Simplify can remap an unchanged contour’s colors from a coincident contour
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:86 (pieceOrigins)
- scenario: Simplify a compound path with two identical contours carrying different per-anchor colors or widths. Both output contours have the same distance score to both originals. The strict score comparison picks the first original for both, so the second loses its own paint data. The source subpath identity needs to survive the refit.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathCommands/simplifyOffset.ts
- size: design
- cause: nearest geometry used as contour identity
- confidence: likely

## Knead can convert text on a dab that never reaches its glyph geometry
- where: packages/path-tools/src/knead/knead.ts:114 (strokeFrom)
- scenario: Drag across the blank side of a wide text box containing one short word, or make a pointer move that brings the brush to a word only at the destination and then release there. The bounds test converts the whole text, but the geometry pass uses the previous pointer as its center and may move none of the glyphs. Commit still lands the destructive conversion.
- evidence: read
- severity: medium
- size: function
- cause: conversion and deformation use different hit regions
- confidence: sure

## Knead silently drops a stroke over text whose font is still loading
- where: packages/path-tools/src/knead/knead.ts:190 (kneadAction)
- scenario: Make a short stroke over text that needs its face parsed for the first time, then release before loading completes. The outline session queues the load, but commit ends the stroke without checking whether text is still waiting. The word stays unchanged and the user gets no notice. The sibling warp action handles this case through the session's drop method.
- evidence: read
- severity: low
- size: line
- cause: pending outline conversion ignored at commit
- confidence: sure

## Retargeting a marked-hidden source leaves the new source without a hiding owner
- where: packages/path-tools/src/pathEffects/hiding.ts:51 (takenOps)
- scenario: Create a hiding effect over an already hidden path, so its source index is recorded in foundHidden. Retarget that slot to a visible path. The visible path is hidden, but the old foundHidden entry survives, so sourcesHiddenBy excludes the new path. Releasing it then leaves it hidden.
- evidence: read
- severity: medium
- size: function
- cause: foundHidden index not cleared on replacement
- confidence: sure

## Expanding an effect with zero rendered parts can delete its hidden sources
- where: packages/path-tools/src/pathEffects/actions.ts:285 (expandOps)
- scenario: Make Repeat Along Path with Hide Sources enabled and set Count to 0, an allowed setting. Expand it. It inserts no paths, deletes the effect, and schedules its hidden sources for deletion. The user loses the original editable objects despite there being no geometry to expand.
- evidence: read
- severity: medium
- size: function
- cause: deletion proceeds with an empty expansion
- confidence: sure

## Expanding a source effect can delete an unselected effect that reads it
- where: packages/path-tools/src/pathEffects/actions.ts:287 (expandOps)
- scenario: Roughen a shape, then Zigzag the resulting live effect. Select only the roughen effect and expand it. The delete cascades to the zigzag effect, which is outside the selected list and receives no replacement. Expanding the source should preserve the downstream effect or decline the expansion.
- evidence: read
- severity: medium
- size: design
- cause: cascading delete only accounts for selected dependents
- confidence: sure

## Outline Stroke replaces a vertex-colored stroke with its placeholder paint
- where: packages/path-tools/src/outlines/outlineStroke.ts:75 (applyOutlineStroke)
- scenario: Outline a path that has red and blue per-anchor stroke colors and a white placeholder stroke paint, as supported by the path renderer. The new fill uses only the white paint and loses the interpolated colors. Conversion changes the visible stroke instead of preserving it.
- evidence: read
- severity: medium
- size: design
- cause: stroke color interpolation discarded on conversion
- confidence: sure

## Outline conversion removes nodes that depend on the source
- where: packages/path-tools/src/outlines/replaceWithPaths.ts:30 (replaceWithPaths)
- scenario: Apply a live Roughen effect with Hide Sources off, then outline the stroke of its original path. The source delete also removes the Roughen effect. The replacement path receives a fresh ID and the batch neither restores the effect nor rebinds its dependency.
- evidence: read
- severity: medium
- size: design
- cause: fresh replacement ID combined with cascading delete
- confidence: sure

## Releasing both a compound parent and its compound child uses stale parent and child placements
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:111 (releaseCompoundAction)
- scenario: Select a compound path and a compound path nested under it, with both at slot zero in their respective sibling lists and the parent first in operand order. The parent is processed first, lifts the child and deletes itself. The child's copies still point at the deleted parent because pathCopy uses the original node snapshot. The batch cannot place both sets of pieces in their intended slots.
- evidence: read
- severity: medium
- size: design
- cause: independent replacement plans for nested operands
- confidence: sure

## Expand can consume a locked hidden source
- where: packages/path-tools/src/pathEffects/actions.ts:324 (expandPathEffectAction)
- scenario: Roughen a path with the default Hide Sources setting, then lock the original via the layer tree. Select the roughen effect and Expand. The action is enabled by effect presence alone and requests deletion of the locked original along with the expansion. It should gate the operation on the full removal plan, as Delete does.
- evidence: read
- severity: medium
- size: function
- cause: enabled predicate ignores the hidden-source removal closure
- confidence: sure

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
<!-- done: 12 findings, files read: 22 -->
