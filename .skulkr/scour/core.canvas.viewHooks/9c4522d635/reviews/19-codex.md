## Fractional canvas regions can sample the neighboring device pixel
- where: packages/core/src/canvas/readback.ts:49 (regionOnCanvas)
- scenario: At density 1.5, a region begins at CSS x=1 and a one-pixel eyedropper sample is another CSS pixel into it. The code adds round(1.5) twice and samples device x=4. The canvas coordinate is CSS x=2, which maps to device x=3.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: independently rounded origin and offset
- confidence: sure

## Radius pixel picks lose overlap order away from the center
- where: packages/core/src/canvas/pixelPick.ts:61 (peel)
- scenario: Pick within a radius of an empty center. A copied child A covers sibling B a pixel to the right, but B has exposed paint elsewhere in the square. The first read finds both and globally excludes both from all later reads, so no stack records that A covers B. When authored order puts B above A, the fallback returns B above A even though the nearer overlap painted A last.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global exclusions discard per-pixel occlusion relationships
- confidence: sure

## View layer selectors keep a stale pick gate after their state changes
- where: packages/core/src/canvas/sceneLayerPaint.ts:77 (createSceneLayerGate)
- scenario: A stable layers selector reads a mutable mode and omits an overlay scene layer when the mode changes. Painting calls the selector again. The gate returns its cached closure for the same surface, selector, visibility and order references, so the omitted layer can still intercept presses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cached result of a stateful selector
- confidence: sure

## A proposal under an override-shown group gets no live tile region
- where: packages/core/src/canvas/proposedBoxes.ts:35 (proposedBoxes)
- scenario: A stored hidden group is shown by a hidden:false override and a gesture proposes a child there. The live slot walk supplies flagsOf and draws into the shown group, but the proposed bounds walk supplies no flagsOf and prunes the stored hidden group. The tile compositor gets no live region for the proposed child, which is absent from the bake.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shown flags omitted from the proposal bounds walk
- confidence: sure

## A view can miss parent paint outside its ordinary hit shape
- where: packages/core/src/canvas/pickWalk.ts:283 (pickWalk)
- scenario: A group painter uses overChildren for an exposed badge outside the group pose and the asking view supplies the paintedOver record. A point on the badge misses the ordinary shape and immediately continues, before the recorded over-paint is tested. The badge should hit its group.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: function
- cause: over-paint tested only after a base shape hit
- confidence: sure

## Canvas slot clips read geometry in the wrong box under a parent frame
- where: packages/core/src/canvas/sceneSlotWiring.ts:85 (wireSceneSlotToScene)
- scenario: A container under a translated frame uses clip:'outline' and an override supplies its path in its local box. The slot's clip lookup drops the world pose that buildSceneTree supplies. The clip uses the override path without the parent translation and can cut away every child. The detached scene walk and the pick walk pass the pose to the same resolver and find the translated clip.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: discarded pose argument
- confidence: sure

## Exporting multiple frames from a later lap exhausts the loop early
- where: packages/core/src/canvas/timelineFrames.ts:96 (renderTimelineFrames)
- scenario: Export a one-second timeline with loop:2 at 4 fps through 2 seconds. Seeking to 1250 ms spends the remaining lap and samples 250 ms into it. Seeking to 1500 ms then sees zero laps left and samples the 1000 ms endpoint, where the 500 ms pose of the second lap should appear.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: absolute export times passed to lap-relative seeks
- confidence: sure

## A timeline export leaves the reverse playback boundary changed
- where: packages/core/src/canvas/timelineFrames.ts:104 (renderTimelineFrames)
- scenario: Export a looping timeline starting from its first lap and request a frame beyond its duration. Animator seek advances its internal lap index. Cleanup restores the remaining loop count and the in-lap time, but neither setLoop nor an in-range seek restores that lap index. Reverse playback can now wrap backward at time zero, where the original first lap would stop.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/playhead.ts
- size: design
- cause: incomplete playhead checkpoint
- confidence: sure

## A custom pose lookup makes nested boolean operands disappear from picks
- where: packages/core/src/canvas/scenePickSource.ts:166 (pathsPosedBy)
- scenario: A boolean group combines a regular group of two rectangles with a third rectangle. A caller supplies getPose to scenePickSource, even one returning the same world poses as the default. pathsPosedBy builds dependencies without children, so booleanOfChildren treats the regular group as an empty operand. The pick path loses the two rectangles that still contribute to the painted result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete dependency adapter
- confidence: sure

## Scene adapters call selection methods with the wrong receiver
- where: packages/core/src/canvas/sceneAdapter.ts:191 (sceneToAdapter)
- scenario: A caller provides a selection class implementing get and set over a private field. Both methods satisfy SceneAdapterSelection. The adapter copies the methods onto itself, so calling adapter.getSelection or adapter.setSelection throws when the method reads that private field on the adapter instance.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound consumer methods
- confidence: sure

## A coincident scene write can cancel a still-active data preview
- where: packages/core/src/canvas/publishPreviews.ts:56 (publishPreviews)
- scenario: A handle previews changing fill from red to blue. Another action independently sets the stored fill to blue. If the handle returns a fresh immutable data object with the same blue fill at the next notification, withReadBack now treats fill as a stored value the handle read back. Undoing the other action makes the scene show red while the first handle is still previewing blue. Returning the same data object would preserve the blue preview through the same sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeated proposed field misidentified as a read-back
- confidence: sure

## Files read

packages/core/src/canvas/pickIndex/scenePickIndex.ts
packages/core/src/canvas/pickReach.ts
packages/core/src/canvas/pickWalk.ts
packages/core/src/canvas/pixelPick.ts
packages/core/src/canvas/pixelRenderRect.ts
packages/core/src/canvas/pixelScale.ts
packages/core/src/canvas/planeClips.ts
packages/core/src/canvas/poseRotation.ts
packages/core/src/canvas/pressTarget.ts
packages/core/src/canvas/proposedBoxes.ts
packages/core/src/canvas/proposedWalk.ts
packages/core/src/canvas/publishPreviews.ts
packages/core/src/canvas/rasterReadback.ts
packages/core/src/canvas/rasterTarget.ts
packages/core/src/canvas/rasterToPng.ts
packages/core/src/canvas/readCanvasPixels.ts
packages/core/src/canvas/readback.ts
packages/core/src/canvas/registerShaders.ts
packages/core/src/canvas/renderDebugSnapshot.ts
packages/core/src/canvas/renderDiagnostics.ts
packages/core/src/canvas/renderNeeds.ts
packages/core/src/canvas/renderSceneToPixels.ts
packages/core/src/canvas/renderSceneToPixelsTypes.ts
packages/core/src/canvas/sceneAdapter.ts
packages/core/src/canvas/sceneClipboard.ts
packages/core/src/canvas/sceneLayerPaint.ts
packages/core/src/canvas/sceneLayerStamps.ts
packages/core/src/canvas/scenePickIds.ts
packages/core/src/canvas/scenePickReads.ts
packages/core/src/canvas/scenePickSource.ts
packages/core/src/canvas/sceneShapes.ts
packages/core/src/canvas/sceneSlotWalk.ts
packages/core/src/canvas/sceneSlotWiring.ts
packages/core/src/canvas/sceneViewRender.ts
packages/core/src/canvas/sceneViewTiles.ts
packages/core/src/canvas/selectRange.ts
packages/core/src/canvas/selectionChrome.ts
packages/core/src/canvas/shownNodes.ts
packages/core/src/canvas/slopsDebugLayer.ts
packages/core/src/canvas/surfaceContribution.ts
packages/core/src/canvas/testing/stubCanvasContext.ts
packages/core/src/canvas/tileHosts.ts
packages/core/src/canvas/tiledView.fixture.ts
packages/core/src/canvas/timelineFrames.ts

<!-- done: 11 findings, files read: 44 -->
