## Outline Stroke keeps a mutable operand list across font loading
- where: packages/path-tools/src/outlines/outlineStrokeAction.tsx:29 (outlineStrokeAction)
- scenario: A host's adapter returns its backing selection array and the action falls back to that selection. If the host changes the array in place while a stroked text face loads, the retry converts the new IDs instead of the IDs that started the operation. The adapter's readonly return type permits a mutable backing array.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/createOutlinesAction.tsx
- size: line
- cause: uncopied IDs across await
- confidence: sure

## Knead converts text that the dab cannot deform
- where: packages/path-tools/src/knead/knead.ts:114 (strokeFrom)
- scenario: Move the brush from more than a radius to the left of a text label directly onto the label and release there. The destination box test converts the text, but kneadPath only acts around the previous pointer position. The release at the same point contributes no dab, so the undo entry destroys text editability without moving the label.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/kneadPath.ts
- size: function
- cause: conversion and deformation use different brush footprints
- confidence: sure

## Knead silently stops waiting for a cold font on release
- where: packages/path-tools/src/knead/knead.ts:190 (kneadAction)
- scenario: Dab over selected text on first use of its face and release before the outline load resolves. The session needs another dab after loading to try the conversion. Commit ends the stroke without converting the text or reporting the pending outline through the session's drop method.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: function
- cause: commit ignores pending conversions
- confidence: sure

## Cut borrows anchor styling from the wrong coincident contour
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:50 (nearestOnOneSubpath)
- scenario: Cut a compound path containing two coincident open contours with different vertex widths. Each cut piece has zero distance to both source contours, so the strict cost comparison always uses the first contour and the second contour's pieces inherit its widths.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/cutJoin.ts, packages/geom/src/booleans/snipAtCrossings.ts
- size: design
- cause: geometric matching discards source contour identity
- confidence: sure

## Anchor provenance after a close can refer to an endpoint the segment does not use
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:13 (segmentStarts)
- scenario: Cut the trailing line in a styled SVG path with commands M0 0 L10 0 L10 10 Z L-10 0. The trailing line leaves (0,0), but its start index is recorded as the anchor at (10,10). The cut endpoint interpolates its width or color from that unrelated anchor.
- evidence: read
- severity: medium
- size: function
- cause: closing command leaves the tracked start at the previous endpoint
- confidence: sure

## Cutting a path removes its attached children
- where: packages/path-tools/src/pathCommands/cutJoin.ts:64 (snipAtCrossingsAction)
- scenario: Cut a path mark that has a child mark by crossing it with a selected line. The original mark is deleted with its child and only copies of the cut geometry are inserted. The child should stay in the scene, as it does when Release Compound Path replaces its parent.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/releaseCompound.ts
- size: function
- cause: replacement deletes the source before preserving its children
- confidence: sure

## Joining paths removes children attached to the second path
- where: packages/path-tools/src/pathCommands/cutJoin.ts:149 (createJoinPathsAction)
- scenario: Join two open paths where the second has an attached child mark. The action copies the second path's geometry into the first and deletes the second with its child. Only the joined geometry survives.
- evidence: read
- severity: medium
- size: function
- cause: deleting the consumed path also deletes its children
- confidence: sure

## Release Compound Path can delete the pieces of a selected child
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:111 (releaseCompoundAction)
- scenario: Select both a compound path mark and its compound child, with the child at sibling index 1 and its parent at index 0. The child is replaced first. The parent then tries to lift the original child ID from the pre-edit scene, so the newly inserted child pieces remain under the parent being deleted. The batch cannot preserve and select both sets of pieces.
- evidence: read
- severity: medium
- size: function
- cause: static sibling ordering and child lifts across overlapping replacements
- confidence: likely

## Retargeting a hidden source to a visible source retains the old exemption
- where: packages/path-tools/src/pathEffects/hiding.ts:51 (takenOps)
- scenario: Create an effect that hides its sources with an already-hidden spine. Its spine index is in foundHidden. Set its spine to a visible path and then Release the effect. Retarget hides the new spine but keeps the old exemption, so Release does not show the new spine again.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/retarget.ts
- size: function
- cause: source ownership flag is retained when changing the source at its index
- confidence: sure

## Expanding an effect with no parts can delete its sources
- where: packages/path-tools/src/pathEffects/actions.ts:285 (expandOps)
- scenario: Make Repeat Along Path with Count set to zero and hideSources enabled, then invoke Expand to Paths. Zero copies are produced, but the effect is still deleted and its exclusively hidden inputs are then deleted too. An expansion with no geometry should leave the editable effect and inputs available.
- evidence: read
- severity: medium
- size: function
- cause: deletion is unconditional when derivation yields no parts
- confidence: likely

## Outline Stroke flattens a multicolored ribbon to one paint
- where: packages/path-tools/src/outlines/outlineStroke.ts:75 (applyOutlineStroke)
- scenario: Outline a brush path carrying a base stroke paint and distinct per-anchor stroke colors. The outline preserves the ribbon's shape but fills every part with the base paint, losing the visible color changes along the stroke.
- evidence: read
- severity: medium
- size: design
- cause: only the base paint is transferred to the outlined region
- confidence: sure

## Outline Stroke changes the mapping of bounds-relative paint
- where: packages/path-tools/src/outlines/outlineStroke.ts:75 (applyOutlineStroke)
- scenario: Outline a thick centered stroke on a rectangle with a bounds-relative linear gradient. The same gradient coordinates now resolve against the larger ribbon bounds. Color stops move even though the command is meant to preserve the painted stroke.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: function
- cause: relative paint copied without rebasing its reference bounds
- confidence: likely

## Outline replacement accepts sources whose locked dependents block deletion
- where: packages/path-tools/src/outlines/replaceWithPaths.ts:33 (replaceWithPaths)
- scenario: Select an unlocked path with a stroke that supplies a locked live effect and run Outline Stroke. The scene adapter resolves the path and the action enables, but the delete attempts to take the locked effect too. Scene removal refuses the cascade, so a command offered as applicable fails.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/sceneOutlinesAdapter.ts, packages/path-tools/src/outlines/outlineStroke.ts, packages/path-tools/src/outlines/createOutlines.ts
- size: function
- cause: applicability checks omit the removal closure
- confidence: sure

## A deferred Outline Stroke uses the zoom from before a font load
- where: packages/path-tools/src/outlines/outlineStrokeAction.tsx:27 (outlineStrokeAction)
- scenario: Invoke Outline Stroke on cold stroked text with a pixel-sized stroke, then zoom from 1× to 2× before the font lands. The retry builds the path with the original scale, so the baked outline on screen is twice the size of the stroke it replaces at commit.
- evidence: read
- severity: low
- size: line
- cause: view scale captured before asynchronous retry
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

<!-- done: 14 findings, files read: 22 -->
