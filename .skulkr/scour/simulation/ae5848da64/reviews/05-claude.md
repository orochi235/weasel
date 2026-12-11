# Findings: simulation

No defects found that I would defend to a fixer. Paths traced and found to hold:

- clockSteps: step-size change mid-run (carries paid time into `base`), clock going back (resets, owes 0), non-positive or non-finite step (one step per moving frame), float-error quotients (`wholeSteps`).
- useSteps / useSimulation, clock mode: restart from `onEnd` inside a frame (kept running via `restarted`), stop then restart inside one step (rebase ends the frame's loop), clock swap (old steps' `stop` runs before the new mount effect's `start`, which rebases), StrictMode remount, unmount mid-frame.
- Frame-loop mode: restart from `onEnd` (request made inside the callback; `useVisibleRaf.request` is idempotent and not cleared after the frame), stop from `onTick`.
- createSimulation: alpha decay clamping and overshoot guard, pin handling per axis, priming of NaN/missing fields, `setForces` initializing only newly installed forces, `setNodes` re-initializing all.
- Handle: `rearm` calls in `alpha`/`alphaTarget` use different thresholds, but `onEnd` can only refire after `restart`, which rearms unconditionally, so the difference never changes behavior.

## Files read
packages/simulation/src/clockSteps.ts
packages/simulation/src/createSimulation.ts
packages/simulation/src/index.ts
packages/simulation/src/pbt.fixture.ts
packages/simulation/src/react.ts
packages/simulation/src/types.ts
packages/simulation/src/useSimulation.ts
packages/simulation/src/useSteps.ts

<!-- done: 0 findings, files read: 8 -->
