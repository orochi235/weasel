## Draft readout buttons operate on a different measurement than the values shown
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:72 (MeasureReadout)
- scenario: Draw a second measurement while the first remains picked. The readout displays the draft but offers Move by, Rotate by and Delete for the saved measurement. A keyboard or second pointer activating a command uses the old offset or deletes the old node. The readout should prevent those mismatched actions during the draft.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: function
- cause: draft display and command targets resolve independently
- confidence: sure

## A zero-length endpoint drag previews an edit that release discards
- where: packages/measure/src/measureActions.ts:169 (measureDragAction)
- scenario: Drag a picked measurement's end onto its other end. The preview collapses the line and the readout shows zero, but releasing restores the previous line because moveEndOps rejects coincident ends. The preview should show the retained measurement when the edit cannot commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview bypasses the commit's endpoint validation
- confidence: sure

## Clear all leaves hidden measurements in the document
- where: packages/measure/src/measureCommands.ts:105 (clearAll)
- scenario: Hide one measurement, leave a second visible and press Clear all. Showing the hidden measurement again reveals it survived, even though the command says it clears all measurements.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clear-all candidates are filtered by visibility
- confidence: sure

## Move by uses stored endpoints while the readout shows edited endpoints
- where: packages/measure/src/measureCommands.ts:17 (current)
- scenario: While a picked horizontal measurement is being edited into a diagonal, activate Move by through a second pointer or keyboard. The displayed diagonal has a vertical offset but the command translates horizontally. Rotate by similarly uses the pre-edit angle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw scene lookup bypasses the displayed override
- confidence: sure

## The start handle of a short measurement can select its end
- where: packages/measure/src/measureHit.ts:35 (measureHitAt)
- scenario: At zoom 1, pick a horizontal five-pixel measurement and press exactly on its start handle. The end lies in the same six-pixel radius and is tested first, so dragging moves the opposite end. Within one measurement, overlapping endpoint hit zones should favor the closer handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed end order within overlapping hit zones
- confidence: sure

## Measurement presses can be claimed far outside the six-pixel hit radius
- where: packages/measure/src/measureLayer.ts:66 (createMeasureLayer)
- scenario: With view scale { x: 4, y: 1 }, press 20 screen pixels to the right of a picked endpoint. The five-world-unit delta passes the six-world-unit scalar reach, so the measurement steals a drag far from its handle.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureActions.ts
- size: function
- cause: maximum per-axis world reach used as an exact screen hit test
- confidence: sure

## Ordinary scene data can be mistaken for measurement geometry
- where: packages/measure/src/measurement.ts:92 (measureEndsOf)
- scenario: A RectPose content mark uses application data { measure: { start: '09:00', end: '17:00' } } for a time interval. It typechecks as scene data and passes the painter's measurement predicate, which reads undefined x/y coordinates instead of leaving the mark to its content painter. The same payload can offer invalid snap points.
- evidence: read
- severity: medium
- fix: packages/measure/src/measurePainter.ts, packages/measure/src/measureHit.ts
- size: design
- cause: generic data field doubles as the node discriminator
- confidence: sure

## Measurement edits do not recheck locks before committing
- where: packages/measure/src/measureActions.ts:181 (measureDragAction)
- scenario: Start moving an unlocked measurement and lock its layer from the layers UI before releasing. The end handler still sends pose and data writes to the now-locked target. It should decline that edit on release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editability checked during hit testing only
- confidence: sure

## Endpoint editing ignores the measure tool's angle step
- where: packages/measure/src/useMeasureTool.ts:57 (useMeasureTool)
- scenario: Configure a 45° angle step, activate the measure tool and Shift-drag a picked endpoint toward 30°. The layer routes it to the contribution's drag binding, which receives no tool angleStep and permits 30°. Shift-drawing from the same anchor with the same active tool constrains to 45°.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureContribution.ts, packages/measure/src/measureActions.ts
- size: function
- cause: option only supplied to the creation binding
- confidence: sure

## The measurement readout clips controls and values on narrow canvases
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:1 (.readout)
- scenario: Install the readout with its registered commands inside a 320px-wide canvas host. Four value cells alone reserve 36ch before labels, gaps and padding, and four labeled buttons share the same unwrapped row. Centering that row places controls and values outside the canvas, where an overflow-hidden host clips them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unwrapped intrinsic width without a canvas-width constraint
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
<!-- done: 10 findings, files read: 22 -->
