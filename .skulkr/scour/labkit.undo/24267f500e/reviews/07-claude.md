# Findings: labkit.part2_2

No defects I would defend to a fixer. Checked and cleared, from reading:

- `trialGuides.ts`: offer/withdraw keeps the newest live offer under StrictMode remount; `snap` flips y by the
  target's `yDir` both ways; `guidesStep` inverts in reverse order and is dropped from saved history by
  `TRIAL_GUIDES_OP` (`state/savedUndo.ts`).
- `useTrialRulers.ts`: the camera `snap` dep works in the canvas world the rulers read, so it needs no flip
  (`rulersPart.tsx` passes the yAxis only to the rulers).
- `historyStamps.ts` / `editStamp.ts`: serialized histories carry `nextEntryId`, so restored ids match saved
  stamps; `maxOf` of no stamps is `-Infinity` and `latestStamp` defaults missing timestamps to 0, so seeding never
  sees NaN; the 0.001 ms nudge survives rounding past 2^43.
- `labRoutes.ts`: base resolution matches Vite's dev/preview handling of a URL base; traversal and NUL are refused.
- `Interstellar.stories.tsx`: the `nebula` prop and "default theme" claims hold (`Lab.tsx:41`).

## Files read
packages/labkit/src/rulers/trialGuides.ts
packages/labkit/src/rulers/types.ts
packages/labkit/src/rulers/useTrialRulers.ts
packages/labkit/src/styles.dev.ts
packages/labkit/src/styles.less
packages/labkit/src/test-setup.ts
packages/labkit/src/testing/lab.ts
packages/labkit/src/testing/lens.ts
packages/labkit/src/testing/liveTest.ts
packages/labkit/src/theme/Interstellar.stories.less
packages/labkit/src/theme/Interstellar.stories.tsx
packages/labkit/src/theme/base.less
packages/labkit/src/theme/index.ts
packages/labkit/src/theme/interstellar.ts
packages/labkit/src/tools/labTool.ts
packages/labkit/src/tools/types.ts
packages/labkit/src/undo/editStamp.ts
packages/labkit/src/undo/historyStamps.ts
packages/labkit/src/undo/index.ts
packages/labkit/src/undo/stateOp.ts
packages/labkit/src/undo/useUndoKeys.ts
packages/labkit/src/vite/index.ts
packages/labkit/src/vite/labRoutes.ts

<!-- done: 0 findings, files read: 23 -->
