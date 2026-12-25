## The readout story supplies a selection that cannot be transformed
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:58 (Held)
- scenario: Open Measuring with its default selected shape. The story inserts only measurement m, so the selection points at a nonexistent node and Move by and Rotate by cannot demonstrate the selected state.
- evidence: read
- severity: low
- size: function
- cause: missing story fixture
- confidence: sure

## The readout displays a different measurement from the one its transform buttons use
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:72 (MeasureReadout)
- scenario: With a 5-unit measurement held, start a new 9-unit measurement or preview moving the held endpoint to 9. The chip shows 9 while Move by still resolves the committed 5-unit offset. The command should use the displayed measurement or be unavailable while that measurement is being edited.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: function
- cause: divergent display and command lookup
- confidence: sure

## Anisotropic zoom lets a measurement claim presses well outside its hit radius
- where: packages/measure/src/measureLayer.ts:66 (createMeasureLayer)
- scenario: At view scale {x: 4, y: 1}, press 20 screen pixels to the right of a picked endpoint. The resulting 5-world-unit offset passes the 6-world-unit radius and an exclusive claim takes the drag. The advertised 6-screen-pixel hit radius should leave this press to the active tool. The measure tool's fallback click uses the same conversion.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureActions.ts
- size: function
- cause: scalar tolerance from the least zoomed axis
- confidence: sure

## A short picked measurement grabs the opposite endpoint at its start handle
- where: packages/measure/src/measureHit.ts:35 (measureHitAt)
- scenario: Pick a 5-screen-pixel horizontal measurement at uniform zoom, then press the center of its start handle. Both ends pass the 6px tolerance and the end wins by iteration order, so the drag moves the opposite endpoint. Within that measurement the closer eligible endpoint should win.
- evidence: read
- severity: medium
- size: function
- cause: fixed endpoint priority within overlapping hit zones
- confidence: sure

## Finishing a measurement on a locked annotation layer attempts a forbidden insert
- where: packages/measure/src/measureActions.ts:69 (measureCreateAction)
- scenario: Lock the notes layer using the scene API, then draw a nonzero measurement on the canvas. The gesture still opens and on release sends an insert to the locked layer, which the scene's lock guard rejects. The action should decline the gesture or discard it if locking occurred during the drag.
- evidence: read
- severity: medium
- size: function
- cause: missing destination lock check
- confidence: sure

## Clear all leaves hidden measurements in the document
- where: packages/measure/src/measureCommands.ts:108 (clearAll)
- scenario: Hide one measurement through the scene's node visibility control and leave another visible. Click Clear all and then show the hidden node again. The hidden measurement reappears because the command only enumerates shown ids, despite promising to clear all measurements.
- evidence: read
- severity: medium
- size: line
- cause: using visible ids for a document-wide command
- confidence: sure

## Endpoint ticks change length and angle when an anisotropically zoomed draft commits
- where: packages/measure/src/measurePainter.ts:45 (MEASURE_PAINTER.paint)
- scenario: At view scale {x: 4, y: 1}, draw a diagonal measurement and release without changing the pointer location. The draft builds a 10px tick perpendicular to the screen line. The committed painter constructs a world-space perpendicular using a scalar mean zoom, so its tick becomes oblique to the screen line and its length depends on orientation.
- evidence: read
- severity: low
- size: function
- cause: constructing fixed-screen geometry in world coordinates with scalar zoom
- confidence: sure

## The readout clips values or controls on narrow canvases
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:1 (readout)
- scenario: Put the readout in a 320px-wide positioned canvas with overflow clipped and all four registered commands. Four labeled buttons and four numeric cells with 9ch minimums occupy one nonwrapping flex row wider than the canvas. Centering the row pushes controls and values outside the visible canvas.
- evidence: read
- severity: medium
- size: function
- cause: fixed single-row layout without a width constraint
- confidence: sure

## Files read

packages/measure/src/MeasureReadout/MeasureReadout.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx
packages/measure/src/MeasureReadout/MeasureReadout.tsx
packages/measure/src/MeasureReadout/index.ts
packages/measure/src/actionIds.ts
packages/measure/src/actionParamSchema.ts
packages/measure/src/icons.gen.ts
packages/measure/src/index.ts
packages/measure/src/measureActions.ts
packages/measure/src/measureCommands.ts
packages/measure/src/measureContribution.ts
packages/measure/src/measureEdits.ts
packages/measure/src/measureHit.ts
packages/measure/src/measureLayer.ts
packages/measure/src/measurePainter.ts
packages/measure/src/measurement.ts
packages/measure/src/measurements.ts
packages/measure/src/testing/rig.ts
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 8 findings, files read: 22 -->
