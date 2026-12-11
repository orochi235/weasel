# Findings: simulation

No defects found that I would defend to a fixer. I checked and set aside these candidates:

- A clock-driven simulation catches up every owed step in one frame (after a long seek, a high rate or a long frame). `docs/unruled.md:1888` already rules on this.
- A pin that is not finite holds the axis where it stands. `docs/unruled.md:1018` rules on this.
- Alpha decay clamping. `docs/unruled.md:1015` rules on this.
- In the React handle, `alphaTarget` re-arms `onEnd` at `> 0` while `alpha` re-arms it at `>= alphaMin`. A user can't observe the difference: `onEnd` can only fire again after `restart()`, and `restart()` re-arms it anyway.
- `restart()` called while the frame loop is already running cannot schedule a second loop, because `VisibleRaf.request` does nothing while a request is outstanding (`packages/react/src/useVisibleRaf.ts:55`).
- On a frame loop, the simulation steps once per display frame. On a clock with no step set, it steps once per 1000/60 ms. The comment in `useSteps` states this choice.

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
