# measure — blind review findings

## A measurement drag that ends where it began still commits an undo step
- where: packages/measure/src/measureActions.ts:167 (measureDragAction, onEnd)
- scenario: press on a measurement under any tool, drag past the threshold, bring the pointer back to the press point (or drag a picked end and let it snap back onto its old spot), release → `moveMeasureOps(node, 0, 0, …)` / `moveEndOps(node, end, sameSpot, …)` still return a setPose+setData pair, and `commitOps` records a "Move Measurement" / "Move Measurement End" history entry that changes nothing; Undo then appears to do nothing. The create path guards the same case (`if (end.x === start.x && end.y === start.y) return;`), so the two drags answer "did anything change" differently.
- evidence: read
- severity: low
- fix: packages/measure/src/measureActions.ts
- size: line
- cause: no zero-change guard before commitOps
- confidence: likely

## Clear all counts and deletes hidden measurements that every other measure path passes over
- where: packages/measure/src/measureCommands.ts:107 (clearAll, `all`)
- scenario: a scene with two visible measurements and one the user hid (node hidden, or a hidden parent) → Clear all deletes the hidden one too, though the readout, hit test, Delete and the current-measurement rule (`currentMeasureId`, `measureHitAt`) all skip hidden ones. Worse, if only the hidden measurement is locked, Clear all is disabled with "Locked" while nothing the user can see is locked; and with only hidden measurements left, Clear all stays enabled although the readout shows nothing. `measureIds` is unfiltered here while every other caller filters by `nodeGates(...).hidden`.
- evidence: read
- severity: low
- fix: packages/measure/src/measureCommands.ts
- size: line
- cause: hidden filter missing on one path
- confidence: likely

## The picked measurement's end handles are drawn when it is locked, but cannot be grabbed
- where: packages/measure/src/measureLayer.ts:49 (createMeasureLayer, draw)
- scenario: pick a measurement, then lock it (or lock its layer/parent) → `draw` still paints the white end handles (it checks only `scene.isHidden`), while `hitTest` → `measureHitAt` drops locked measurements, so the handles show as editable but a press on them passes through to the tool. The handle drawing and the hit test answer "is this pick editable" differently.
- evidence: read
- severity: low
- fix: packages/measure/src/measureLayer.ts
- size: line
- cause: draw checks hidden only, hit test checks hidden and locked
- confidence: likely

## The readout story ignores edits to `from` and `to`
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:32 (Held)
- scenario: open any MeasureReadout story and change the `from` or `to` arg in the controls → nothing changes, because the scene and its measurement are built once in a `useState` initializer from the first args; only `selected` (passed through `Deps`) follows the controls.
- evidence: read
- severity: low
- fix: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx
- size: function
- cause: args captured in a one-time useState initializer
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
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 4 findings, files read: 21 -->
