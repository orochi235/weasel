# Findings: measure

## A picked measurement's end that coincides with another measurement's end cannot be dragged
- where: packages/measure/src/measureHit.ts:29 (measureHitAt); packages/measure/src/measureLayer.ts:62 (createMeasureLayer hitTest)
- scenario: Two measurements are chained end to start. This is the ordinary case, because `measureEndSource` exists to snap a new end onto an existing one. The user picks the older one and presses on the shared point to move its end. `measureHitAt` scans ends newest first and ignores the pick, so it returns the newer measurement's end. In the layer, `onPickedEnd` is then false. Under the measure tool the layer returns null, and the drag starts a new measurement instead of moving the picked end. Under any other tool, `measureDragAction` sees a hit on a measurement that is not picked (`end` = null), so it carries the newer measurement whole and moves the pick onto it. Expected: the picked measurement's ends win the hit at a shared point, since the layer's own rule is that only the picked one's ends take a drag.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureLayer.ts
- size: function
- cause: hit order ignores the pick
- confidence: sure

## A whole-measurement drag that ends where it began commits a no-op undo step
- where: packages/measure/src/measureActions.ts:168 (measureDragAction onEnd)
- scenario: The user drags a measurement's line away, then back to the press point, and releases. `moveMeasureOps(node, 0, 0, frameAt)` still returns a setPose and a setData op whose `from` and `to` are equal. `commitOps` filters only empty batches (`defaultCommitAdapter.ts:78`), so a "Move Measurement" entry that changes nothing lands in history. The same happens when an end drag snaps back to its own position. `measureCreateAction` already guards this case (`end.x === start.x && end.y === start.y`). The drag action has no such guard.
- evidence: read
- severity: low
- size: line
- cause: no zero-delta guard on commit
- confidence: likely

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
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 2 findings, files read: 21 -->
