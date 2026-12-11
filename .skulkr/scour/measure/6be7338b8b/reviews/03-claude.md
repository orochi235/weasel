## A newer measurement's end sitting on the picked measurement's end shadows it, so the picked end cannot be dragged
- where: packages/measure/src/measureHit.ts:28 (measureHitAt)
- scenario: draw measurement A, then measurement B starting where A ends (the `measure-ends` snap source pulls B's start exactly onto A's end, so chained measurements share endpoints routinely). Pick A, press on A's end. `measureHitAt` scans ends newest first and returns `{ id: B, part: 'start' }`. In `createMeasureLayer.hitTest` (measureLayer.ts:63) `onPickedEnd` is false, so under the measure tool the layer returns null and the drag starts a new measurement; under any other tool `measureDragAction` (measureActions.ts:150) sees `ms.picked.get() !== hit.id`, so it carries all of B instead of moving A's end. The picked measurement's handle is drawn right there, but the end it marks is unreachable. Should prefer the picked measurement's ends before the newest-first scan.
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureLayer.ts
- size: function
- cause: hit order ignores the pick
- confidence: sure

## Dragging an end can commit a zero-length measurement, which creating one refuses
- where: packages/measure/src/measureActions.ts:166 (measureDragAction onEnd)
- scenario: with a grid snap source, drag the picked measurement's start onto the grid point its end sits on. `moveEndOps` commits start === end. `measureCreateAction` drops exactly this case (`end.x === start.x && end.y === start.y` → no node), so the two paths answer "is a zero-length measurement allowed" differently; the result is a node that draws two crossing ticks, reads Distance 0, and leaves Move by / Rotate by permanently disabled until it is deleted.
- severity: low
- fix: packages/measure/src/measureActions.ts
- size: line
- cause: zero-length check only on create path
- confidence: sure

## The readout story ignores changes to `from` and `to` args
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:32 (Held)
- scenario: in forge, edit the `from`/`to` controls of any story: the scene is built once in a `useState` initializer, so the measurement and readout keep the first values; only `selected` (passed to `Deps` each render) reacts. The controls are offered and silently do nothing.
- severity: low
- size: function
- cause: args captured in useState initializer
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

<!-- done: 3 findings, files read: 21 -->
