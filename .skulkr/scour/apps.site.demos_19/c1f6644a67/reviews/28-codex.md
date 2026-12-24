## Scrubbing to the last untangling attempt loses its identity after a solver fallback
- where: apps/site/demos/pinWarpSolverLab/meshModel.ts:65 (meshModelOf)
- scenario: Drag a pin far enough that an untangling solve ends with a piece still folded. The solver reports the last attempted round, then reports the fallback result with the same stage and round. Pick the penultimate slider position and drag again until that round is the final reported step of a solve without fallback. The pick still matches by stage and round, although the two samples in the original trace had different geometry. The trace and picker should identify the fallback as its own result so the two samples can be distinguished and described correctly. The current caption also describes the fallback as an energy-lowering round even though it restores local/global geometry.
- evidence: read
- severity: low
- fix: packages/geom/src/warp/arap.ts, apps/site/demos/pinWarpSolverLab/solverTrace.ts, apps/site/demos/pinWarpSolverLab/SolverPanel.tsx
- size: design
- cause: fallback emitted with the last attempted round's identity
- confidence: sure

## Turning the mesh off leaves the mesh's inversion marks on the canvas
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:161 (createMeshLayers)
- scenario: Open Disc, scrub to Step 2, and choose Mesh Off. The triangle layer goes away while the magenta triangle rings and heavy edges stay visible. Off should hide both mesh overlays while keeping the solver readout available.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: display mode only gates the lower layer
- confidence: sure

## The median resize panel loses the correct width on a second drag
- where: apps/site/demos/rotatedResize/panels.tsx:220 (MedianPanel)
- scenario: From Reset, drag the lower-right green handle right by 40 pixels and release, then drag the same handle right again. The first drag decreases teal's diagonal angle and thus its stored rotation. On the second drag, orange adds the full horizontal delta to its width and teal projects more of that delta onto its width axis than green or purple. Both widths exceed green's, so their component-wise median exceeds the correct width despite the caption's claim.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/panels.tsx
- size: line
- cause: the recovery claim assumes every resize starts from matching poses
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

<!-- done: 3 findings, files read: 18 -->
