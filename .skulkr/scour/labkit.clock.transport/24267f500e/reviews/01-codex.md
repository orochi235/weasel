# labkit.clock_1 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered held clocks, frame hooks, transport and replay controls, and advancing a non-seekable clock.

## Updating a held clock can fire frame callbacks during React rendering

Medium severity. Confirmed by source inspection in `packages/labkit/src/clock/HeldClock.tsx` at `createHeldKeeper` and `HeldClock`, and in `packages/labkit/src/clock/runTo.ts` at `runTo`. When a mounted, non-seekable held clock advances, render-time memoization reuses its existing handle and runs it forward with synchronous clock frames. Listeners installed by the previous commit can run during that render, despite the frame hook's outside-render contract. Imperative content can advance before the new held time commits, and callbacks that update React state can encounter render-phase updates. Advance the existing handle at commit time or prepare an isolated clock before publishing it.
