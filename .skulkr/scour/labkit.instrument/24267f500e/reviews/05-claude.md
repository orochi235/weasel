# Findings: labkit.part1_2

No defects found that I would defend to a fixer. Checked and found consistent:

- `useJob`: token/live guards on every progress and state write, abort on start/cancel/unmount, StrictMode re-arm of the auto start, `begin` applied before launch (the trial's setter is the synchronous store's `updateTrialState`, so `beginThenLaunch` launches at once), epoch handling for auto and manual jobs, and `key` compared element-wise.
- `JobCapability` / `JobStatus` / `JobHandle` docs against `useJob` behavior (auto re-runs on every key change, idle after cancel, `done` with failures).
- `serializers.ts`: every table built with `setOwn`, so no prototype-chain lookups on instrument names.
- `types.ts` docs checked against code: default `snapshotOn` (`useTrialSnapshot.ts:19`), `dragDrop` without `canvas` throws (`trial/homeView.ts:24`), `onDragOver` asked again at release (`dragdrop/DragDropRuntime.tsx:134`), `pickUp` warns and is not called (`trial/useTrialDragDrop.tsx:12`).
- `kitSettings.ts`: default `LOUPE_WHEEL_RATE` 0.002 lies inside [0.0005, 0.01] and on the 0.0005 step grid.
- `Lightbox.less` against `Lightbox.tsx`: the open button is a direct child of `.lk-lightbox`, so the hover selector reaches it; the scrim's `::before` inset and the expanded padding use the same margin in the same shorthand order.

## Files read
packages/labkit/src/instrument/defineInstrument.ts
packages/labkit/src/instrument/serializers.ts
packages/labkit/src/instrument/types.ts
packages/labkit/src/instrument/undo.ts
packages/labkit/src/job/index.ts
packages/labkit/src/job/types.ts
packages/labkit/src/job/useJob.ts
packages/labkit/src/kitSettings.ts
packages/labkit/src/layers/index.ts
packages/labkit/src/lightbox/Lightbox.less

<!-- done: 0 findings, files read: 10 -->
