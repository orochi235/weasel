## Shape-following dilation fills hollow shapes before cutting out their ink
- where: packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)
- scenario: Select an unfilled circle with a visible stroke and the default solid shape-following outline. Both dilation and cut use a solid disk because the path is closed. The outline disappears along the inside edge of the stroke, where there is empty space for the dilation to reach.
- evidence: read
- severity: medium
- size: line
- cause: path closure substituted for fill presence
- confidence: sure

## An inner-only stroke fails to hide a selected outline behind it
- where: packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)
- scenario: Put an unfilled rectangle with an 8-unit inner stroke in front of part of a selected outline. Its ink has zero outset and positive inset, so the mask skips it entirely and the outline paints over the visible stroke.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: outward reach substituted for stroke presence
- confidence: sure

## A rotated derived shape can reuse an edge at its old orientation
- where: packages/editing/src/chrome/shapeOutline.ts:148 (edgeOfReach)
- scenario: Select a derived path with a nonzero stroke and a dashed selection outline, then rotate the derived node without changing the nodes supplying its geometry. The derived path object stays the same, but its silhouette is framed by the new pose. The edge cache returns the old world-space edge by derived path identity before checking the pose.
- evidence: read
- severity: medium
- size: function
- cause: world-space edge keyed on unframed geometry
- confidence: likely

## Shape outline benchmark writes literal backslash-n between records
- where: packages/editing/src/chrome/shapeOutline.bench.ts:120 (benchmark test)
- scenario: Run the documented command with SHAPE_OUTLINE_BENCH_OUT set. Multiple rounds append JSON objects separated by the literal characters backslash and n, so the output cannot be parsed as one JSON object per line.
- evidence: read
- severity: low
- size: line
- cause: double-escaped newline
- confidence: sure

## Shape-following outlines silently cap their configured width
- where: packages/editing/src/chrome/shapeHighlight.ts:67 (inkOutlineCommands)
- scenario: Set a solid shape-following outline to 20 screen pixels on a DPR 2 display. The pass asks for 40 device pixels of dilation, which the renderer caps at 32. The outline is 16 screen pixels wide, while the traced path used for a dashed outline accepts the configured 20.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: dilation selected without checking its device-pixel limit
- confidence: sure

## Shape-following overlay ignores a caller's null pose
- where: packages/editing/src/chrome/overlay.ts:235 (buildSelectionLayer)
- scenario: Supply a scene and a getPose callback returning null for a selected shape to skip it, as SelectionOverlayLayerOptions documents. The box path and handles skip that id, but the shape path substitutes the stored pose and still draws an outline.
- evidence: read
- severity: medium
- size: function
- cause: explicit skip treated as missing resolver
- confidence: sure

## Masks use scene order even when the drawing view reverses its layers
- where: packages/editing/src/chrome/outlineMask.ts:47 (occludersOf)
- scenario: Put overlapping shapes in two scene layers, select the one later in scene order, then use the view's layerOrder to put the other layer on top. Both layers pass the painted filter, but the node now in front appears before the selection in renderOrderNodes and cannot mask it. The reverse case can mask the outline with ink painted behind the selection.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts, packages/core/src/canvas/drawEnvelope.ts
- size: design
- cause: view order reduced to a visibility predicate
- confidence: sure

## Moving an occluder through the pose resolver leaves its mask behind
- where: packages/editing/src/chrome/outlineMask.ts:152 (createOutlineMasker)
- scenario: Draw a shape-following masked outline with an overlapping later node. Change the later node's resolved position through the layer's getPose callback while keeping the scene and selected shape stationary. On redraw the cache returns the previous clip, so the outline stays cut where the later node used to be and is visible at its new position.
- evidence: read
- severity: medium
- size: design
- cause: mask cache omits externally resolved occluder poses
- confidence: sure

## The mask search can miss ink within the outline's screen width under anisotropic zoom
- where: packages/editing/src/chrome/outlineMask.ts:155 (createOutlineMasker)
- scenario: At scale x=1, y=3 with a 6 px solid outline, place a later filled rectangle 5 world units to the right of a fill-only selected rectangle. The outline extends 6 px horizontally into the occluder, but the mask searches only (6+1)/2 = 3.5 world units outside the selected ink, and rejects that occluder.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: mean zoom used to bound per-axis screen reach
- confidence: sure

## Files read

packages/editing/src/chrome/affordances/cornerResize.ts
packages/editing/src/chrome/affordances/rotateCursor.ts
packages/editing/src/chrome/affordances/rotationHandle.ts
packages/editing/src/chrome/edgeCarry.ts
packages/editing/src/chrome/handleCommands.ts
packages/editing/src/chrome/outlineMask.bench.ts
packages/editing/src/chrome/outlineMask.ts
packages/editing/src/chrome/overlay.ts
packages/editing/src/chrome/rotationBadge.ts
packages/editing/src/chrome/rotationHandleGeometry.ts
packages/editing/src/chrome/selectionChrome.ts
packages/editing/src/chrome/selectionPose.ts
packages/editing/src/chrome/shapeHighlight.ts
packages/editing/src/chrome/shapeOutline.bench.ts
packages/editing/src/chrome/shapeOutline.ts
packages/editing/src/chrome/shapeOutlinePass.ts

<!-- done: 9 findings, files read: 16 -->
