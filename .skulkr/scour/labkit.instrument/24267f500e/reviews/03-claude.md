## `JobCapability.key` doc says a job with no `key` runs only on `start()`, but an `auto` job without one starts on mount and on every trial restart
- where: packages/labkit/src/job/types.ts:22 (JobCapability.key)
- scenario: an instrument declares `job: { auto: true, run, onItem }` with no `key`. The `key` doc says it "runs only when something calls `start()`", but `useJob`'s key effect (useJob.ts:192-194) calls `start()` on mount (`started.current` is false), and again on every epoch change from `useTrialJob` (Reset or a loaded snapshot). An author who reads the `key` doc expects no run until a button is pressed and gets one on every load. The sentence should say it applies to a job that is not `auto`.
- evidence: read
- severity: low
- fix: packages/labkit/src/job/types.ts
- size: line
- cause: doc stops before the auto case
- confidence: sure

## A `begin` whose updater the trial's setter never runs leaves the job `running` forever and retries on every layout effect
- where: packages/labkit/src/job/useJob.ts:90-109 (beginThenLaunch), 179-181 (layout-effect retry)
- scenario: `useTrialJob` passes `setState: next => store.getState().updateTrialState(trialId, next)`. If that call never runs the updater, for example when the trial record is gone or the setter skips the update, `began.done` stays false. `start()` has already set `status: 'running'`, `tryLaunch` returns false, and `pendingLaunch` keeps the retry. The layout effect then calls it on every render, and nothing clears it or ends the run. Expected: the run fails, or launches from `stateRef.current`, instead of leaving `status: 'running'` with nothing behind it. A `useState` setter reaches the same state when React bails out of re-rendering the component that holds `useJob`.
- evidence: read
- severity: low
- fix: packages/labkit/src/job/useJob.ts
- size: function
- cause: retry has no bound or fallback
- confidence: likely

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

<!-- done: 2 findings, files read: 10 -->
