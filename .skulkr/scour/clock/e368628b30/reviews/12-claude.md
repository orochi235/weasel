## A non-seekable clock is moved without running by a `duration` write, `declare` or `override`
- where: packages/clock/src/clock.ts:96 (setDuration), packages/clock/src/clock.ts:140 (applyRun)
- scenario: `createClock({ duration: 1000, seekable: false, rate: 1, mix })`, played to elapsed 800. `clock.duration = 500` keeps the phase (0.8) and lands elapsed at 400, a jump backward; `clock.duration = 2000` jumps it forward to 1600. `declare({ duration: 1000, origin: 300 })` (origin was 0) moves elapsed from 800 to 500 to keep the shown time. `ClockSpec.seekable: false` promises "time can only move by running: no seek", and `seek` throws on such a clock, but these three paths reposition it anyway. A simulation built up by running sees time jump without steps, and its mix is sent `mix.seek(400)` by `followMix`, which `ClockSpec.mix` says throws past the mix's tape. Either these paths should leave a non-seekable clock's elapsed alone (clamping only to the new span), or the docs should state the exception.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: span-change paths never consult `seekable`
- confidence: likely

## Going from an endless run to a finite one places the clock two different ways
- where: packages/clock/src/clock.ts:109 (setDuration, else branch) vs packages/clock/src/clock.ts:147 (applyRun)
- scenario: An endless clock (`duration` omitted, `loop: 3`) at elapsed 2500. `clock.duration = 1000` clamps elapsed to the span and leaves it at 2500, which is pass 2, halfway through. Calling `declare({ duration: 1000, loop: 3 })` or `override({ duration: 1000 })` from the same state instead reads it as pass 0 with `into` 2500 (`finite ? passOf(run) : { pass: 0, into: run.elapsed }`), and `placeIn` clamps that to the first pass, so elapsed ends at 1000 (end of pass 0). The same move from endless to 1000 ms passes lands in pass 2 or pass 0 depending on which API made it.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: two implementations of the endless-to-finite placement
- confidence: sure

## A clock whose target element is replaced while every clock is out of sight stays frozen
- where: packages/clock/src/useClockLoop.ts:85 (frame callback), packages/clock/src/useClockLoop.ts:36 (syncObserved)
- scenario: One clock, registered with a target, is playing and is out of view. Each frame rebases it and sets no `live`, so the loop stops. The target's ref then points at a new element that is in view (a remount, a list re-key). Nothing observes the new element: `syncObserved` runs only on a frame or on a registry change, and the IntersectionObserver callback only fires for elements it already observes. The clock is not inert, but its one wake has already fired (`wakeFired` stays set because nothing syncs it), so it never asks for a frame. It stays paused on screen until something unrelated requests a frame. It should start playing as soon as its element is in view.
- evidence: read
- severity: low
- fix: packages/clock/src/useClockLoop.ts
- size: function
- cause: target re-resolution only happens inside frames the loop has stopped asking for
- confidence: likely

## Files read
packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/mixFollow.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/ramp.ts
packages/clock/src/react.ts
packages/clock/src/registry.ts
packages/clock/src/speeds.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts

<!-- done: 3 findings, files read: 13 -->
