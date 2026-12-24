## Turning the mesh off leaves inversion markers on the canvas

- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:161 (createMeshLayers)
- scenario: Pick S bar, scrub to step 2 with turned-over triangles, then set Mesh to Off. The mesh fill and wire disappear, but the magenta rings and heavy outline segments remain. Off should hide both parts of the mesh overlay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: display mode is checked only by the lower layer
- confidence: sure

## Reset can reopen path editing with no selected path

- where: apps/site/demos/pathEditLabScene.ts:52 (usePathEditTrial)
- scenario: Delete the lab's path after leaving anchor edit, then click Reset. The path returns and the editing ID is restored, but the path selection remains empty. Reset should restore the selected path from the opening state. The fresh scene has no selection of its own, so labkit only narrows the existing selection, and useSelection seeds each scene object once.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial selection lives in a one-time hook seed instead of the scene factory
- confidence: sure

## Adjacent pitches overlap in the score roll

- where: apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)
- scenario: Choose Dread with urgency set to zero. The cluster chord holds its root and the note one semitone higher together. On the demo's 230px roll those notes start only 225/92 pixels apart, but each bar is 5px high, so the two pitches merge into one band. Each pitch should have its own visible row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed bar height exceeds semitone spacing
- confidence: sure

## The median panel loses the correct size on consecutive resizes

- where: apps/site/demos/rotatedResize/panels.tsx:220 (MedianPanel)
- scenario: Drag the green bottom-right handle 40px horizontally right from the opening pose and release. Then drag that handle 20px farther right. The first resize leaves green, purple and teal at the same size, but reduces teal's rotation. On the second resize that smaller angle gives teal a width increase between green's projected increase and orange's full horizontal increase, so the median lands on teal's width instead of recovering green's width as the panel claims.
- evidence: read
- severity: low
- fix:
- size: line
- cause: recovery claim assumes all panels start each drag at the same pose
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
