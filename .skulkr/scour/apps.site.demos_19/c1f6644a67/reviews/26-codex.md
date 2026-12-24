## Reset reopens anchor editing with the path still deselected
- where: apps/site/demos/pathEditLabScene.ts:50 (usePathEditTrial)
- scenario: In an anchor lab, leave path edit, clear the object selection, then Reset. The reset handler reopens anchor editing but never restores the path's object selection. The fresh scene has no selected IDs, so useTrialScene preserves the empty selection, and useSelection only applies its initial selection once per store. Reset should restore the opening selection as well as the editing ID.
- evidence: read
- severity: medium
- size: line
- cause: initial selection is seeded on mount only
- confidence: sure

## Mesh Off leaves triangle markers visible
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:161 (createMeshLayers)
- scenario: Open Disc, scrub to step 2, then pick Mesh Off. The mesh fill and wire disappear, but the magenta rings still mark the turned-over mesh triangles, because the second layer ignores the display choice. Off should hide the triangle visualization.
- evidence: read
- severity: low
- size: function
- cause: display mode is checked by only one layer
- confidence: sure

## The median overlay stops recovering the correct width after a second resize
- where: apps/site/demos/rotatedResize/panels.tsx:220 (MedianPanel)
- scenario: Drag the green bottom-right handle horizontally 60 px to the right, release, then repeat. The first drag makes teal's angle shallower while purple and green keep 30 degrees. On the second drag teal projects more of the horizontal delta into width than purple does, and orange applies the whole delta to width. The median then picks teal's width, which is larger than green's, while the caption still claims size recovery.
- evidence: read
- severity: low
- size: line
- cause: the caption assumes the variants share an initial rotation on every drag
- confidence: sure

## The solver panel overflows narrow canvas containers
- where: apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css:23
- scenario: Give the full-width lab less than 270 px plus its right inset, as can happen in a narrow site pane. The right-anchored panel keeps its 270 px width and extends left of the canvas, taking controls and text outside the pane. The panel should fit the available width.
- evidence: read
- severity: low
- size: line
- cause: fixed panel width without a container-relative cap
- confidence: sure

## Files read

apps/site/demos/forceGraph/graph.ts
apps/site/demos/forceGraph/overrides.ts
apps/site/demos/pathEditLabScene.ts
apps/site/demos/pathEffectLab.module.css
apps/site/demos/pathEffectLab.tsx
apps/site/demos/pathLab/pathLab.module.css
apps/site/demos/pathLab/pathLab.tsx
apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css
apps/site/demos/pinWarpSolverLab/SolverPanel.tsx
apps/site/demos/pinWarpSolverLab/meshLayer.ts
apps/site/demos/pinWarpSolverLab/meshModel.ts
apps/site/demos/pinWarpSolverLab/presets.ts
apps/site/demos/pinWarpSolverLab/solverTrace.ts
apps/site/demos/rotatedResize/math.ts
apps/site/demos/rotatedResize/panels.tsx
apps/site/demos/score/scoreRoll.ts
apps/site/demos/shapedVisualOrder.ts
apps/site/demos/warpLab.tsx

<!-- done: 4 findings, files read: 18 -->
