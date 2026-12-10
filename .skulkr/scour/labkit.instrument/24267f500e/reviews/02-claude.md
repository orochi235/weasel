# Findings: labkit.part1_2

No defects found that I would defend to a fixer. Checked and cleared:

- `useJob`: superseded and canceled runs are fenced by the token in `drive`. The `begin` retry always gets a render because `start` sets a fresh progress object. The trial's real setter (`updateTrialState` via `useTrialJob`) runs the updater synchronously. StrictMode re-runs the auto start through `started.current = false`. Changing the epoch cancels a non-auto job and restarts an auto one, as documented.
- `serializers.ts`: every table is built with `setOwn`, so no lookup goes through the prototype chain.
- The docs in `types.ts` match the code: the `pickUp` dev warning (`useTrialDragDrop.tsx`), the default `snapshotOn` with `guides.change` (`useTrialSnapshot.ts`) and the undo default (`undo.ts`).
- `kitSettings.ts`: the default `LOUPE_WHEEL_RATE` = 0.002 sits inside min/max and on the step. `useLoupe` reads `loupe.wheelRate`.
- `Lightbox.less`: its selectors match the `Lightbox.tsx` DOM. `.lk-lightbox__open` is a direct child of the root. The frame is positioned above the scrim's `::before` backing. The close button is absolute with `z-index: 1`.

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
