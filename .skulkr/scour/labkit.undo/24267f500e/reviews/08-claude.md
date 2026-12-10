## An inline `rulers` option object rebuilds the rulers on every render, resetting their view and re-offering them
- where: packages/labkit/src/rulers/useTrialRulers.ts:27 (useOfferedRulers)
- scenario: a camera given `rulers={{ unit: MM, lengths: [...] }}` written inline in JSX (or any option whose `unit`/`lengths` is a fresh object each render) changes `unit`/`lengths` identity every render, so the `useMemo` calls `createRulers` again. The new Rulers starts from `initial()` (`view: null`, `pointer: null`, `draft: null`). The effect withdraws and re-offers it, and `useCameraRulers` rebuilds the surface contribution. Until the camera writes its view again, `trial.snap` and the snap dep read `rulers.get().view === null`. That loses snapping and any in-flight draft guide, and re-registers the contribution on every render. The memo should key on the option's values rather than the identity of its sub-objects, or the docs should say the option must be stable.
- evidence: read (createRulers in packages/guides/src/rulers/createRulers.ts:81 builds fresh state per call)
- severity: low
- fix: packages/labkit/src/rulers/useTrialRulers.ts
- size: function
- cause: memo keyed on object identity of option parts
- confidence: likely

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
