## Re-offering rulers leaves `target` null while the offer stands, so snapping and the snap dep's view go dead
- where: packages/labkit/src/rulers/trialGuides.ts:89 (useTrialGuides, `offer`)
- scenario: the effect in `useOfferedRulers` re-runs (React StrictMode's mount/unmount/mount in dev, a `yAxis` change, or a new `rulers` from an inline `lengths` array/`unit` object): cleanup queues the `filter` updater, then the new `offer(t2)` queues the append and sets `target.current = t2` at once. When React later runs the queued updaters in order, the filter updater sets `target.current = next.at(-1) ?? null` from a list that does not yet hold t2, so it becomes `null`; the append updater never sets it. Result: `offers` is `[t2]` (`offered` true, Guides menu shown) but `target.current` is null, so `trial.snap(p)` returns `p` unsnapped and `createPointSnapDep`'s view getter answers `null` until another offer arrives. It should point at t2.
- evidence: read (traced updater order)
- severity: high
- fix: packages/labkit/src/rulers/trialGuides.ts
- size: function
- cause: side effect on a ref inside a state updater, ordered against a synchronous write
- confidence: sure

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

<!-- done: 1 findings, files read: 23 -->
