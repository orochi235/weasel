# Findings: labkit.part1_2

No defects found. Checked: `useJob`'s token/abort/begin-retry paths against `useTrialJob`'s store setter and
restart epoch; StrictMode remount of an `auto` job; the serializers' `setOwn` keying; the `types.ts` doc claims
(default `snapshotOn` matches `useTrialSnapshot.ts:19`, `dragDrop` without `canvas` throws in `homeView.ts:24`,
`pickUp` warns in `useTrialDragDrop.tsx:12`); `Lightbox.less` selectors against the class names `Lightbox.tsx` sets.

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
