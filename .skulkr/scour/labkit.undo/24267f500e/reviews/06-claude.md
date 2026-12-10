## Rulers are rebuilt and re-offered on every render when the `rulers` option is written inline
- where: packages/labkit/src/rulers/useTrialRulers.ts:26 (useOfferedRulers)
- scenario: `<TrialSceneCanvas rulers={{ unit: { system: MM } }}>` (or `lengths: [...]` written inline) hands a fresh `unit`/`lengths` object each render. `useMemo` keys on those identities, so every render of the canvas calls `createRulers` again, the effect withdraws the old offer and makes a new one (two `setOffered` updates per render), and `useSceneRulers`/`useCameraRulers` rebuild the contribution, guides layer and snap sources. A guide drag in progress lives in the old `Rulers`, which the dispatcher then loses mid-gesture, and the trial re-renders on each re-offer. The rulers should be rebuilt only when the unit or lengths change in value.
- evidence: read (traced through `useSceneRulers.tsx:28` and `rulersPart.tsx:26`; the inline object is an ordinary JSX prop shape)
- severity: medium
- fix: packages/labkit/src/rulers/useTrialRulers.ts
- size: function
- cause: memo keyed on option object identity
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
