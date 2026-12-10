## A re-offered camera leaves `target` stale or null: the withdraw updater runs after the new offer's synchronous write
- where: packages/labkit/src/rulers/trialGuides.ts:93 (useTrialGuides, `offer`)
- scenario: `offer` writes `target.current = t` at once, but its withdrawal writes `target.current = next.at(-1)` inside a `setOffers` updater, and React runs that updater later, during the next render. Take any withdraw followed by a re-offer within one commit: StrictMode's mount, unmount, remount of the effect in `useOfferedRulers`, or the rulers memo rebuilding when `yAxis`, `store` or the option changes. The queue then runs add A, remove A (which sets `target.current = null`), add A' (which never touches `target`). The result is `offered === true` while `target.current === null`, so `trial.snap` returns `p` unsnapped and `snapDep` sees no view, so the guide drags and the camera's actions stop snapping. With two cameras, re-offering B leaves the target on A, which has the wrong `yDir` and view. It should be the most recent live offer.
- evidence: read
- severity: medium
- fix: packages/labkit/src/rulers/trialGuides.ts
- size: function
- cause: side effect in a deferred state updater, racing a synchronous ref write
- confidence: likely

## Rulers are rebuilt and re-offered on every render when the `rulers` option is written inline
- where: packages/labkit/src/rulers/useTrialRulers.ts:25 (useOfferedRulers)
- scenario: `rulers={{ unit: { system: METRIC }, lengths: [...] }}` declared inside a component's render gives a fresh `unit` and `lengths` each render. The `createRulers` memo keys on them by identity, so every render builds new rulers, which lose their view state. The effect then withdraws and re-offers them, which calls `setOffers` in the trial and renders it again. In the worst case that loops, and each pass also hits the stale-`target` race in the finding above. Rulers should be keyed on the option's contents, not its identity.
- evidence: read
- severity: low
- size: function
- cause: memo keyed on object identity of caller-built option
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

<!-- done: 2 findings, files read: 23 -->
