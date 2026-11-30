## Making an endless run finite answers "where does the playhead go" two ways: a `duration` write keeps `elapsed`, `declare`/`override` move it to the end of pass 0
- where: packages/clock/src/clock.ts:144 (applyRun) vs packages/clock/src/clock.ts:103 (setDuration)
- scenario: clock opened with no `duration`, `loop: true`, played to `elapsed` 7000. `clock.duration = 3000` → the else branch clamps to the (infinite) span, so `elapsed` stays 7000 (pass 2, phase 1/3). The same change through `handle.declare({ duration: 3000, loop: true })` or `override({ duration: 3000 })` → `finite` is false, so `{ pass: 0, into: 7000 }`, and `placeIn` clamps `within` to 3000: `elapsed` 3000, `edge` true (end of pass 0). Both paths are documented as keeping the pass; they put the playhead two passes apart. With `loop` 1/false both land at 3000, so it shows only on looping runs whose length follows their content.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: endless→finite case handled separately in each path
- confidence: sure

## `holdPosition` puts a time near a pass's end onto the next pass's start when the sum rounds onto the line, which `placeIn` explicitly guards against
- where: packages/clock/src/hold.ts:89 (elapsedOn)
- scenario: a position recorded under another `duration`/`origin`, far enough out that `pass * clock.duration + within` (with `within` just under `clock.duration`) rounds to `(pass + 1) * clock.duration`. `elapsedOn` returns line `'start'` (because `within !== clock.duration`), so the seek reads as pass + 1, phase 0. `pending()` then returns null, since `target === wanted`, so the hold reports success on the wrong pass. `placeIn` in clock.ts handles this exact case (`within > duration / 2 && sum >= line` → stands at the end). The two placement paths disagree.
- evidence: read
- severity: low
- fix: packages/clock/src/hold.ts (reuse clock's line rule)
- size: function
- cause: duplicated placement logic missing the rounding guard
- confidence: likely

## A reopened clock whose spec has `start: 'end'` and no `duration` throws on `reset()` once its duration is made endless
- where: packages/clock/src/clock.ts:330 (createClock / opening)
- scenario: `createClock({ start: 'end', loop: false }, { elapsed: 500, rate: 0, duration: 1000 })` succeeds, because `opening()` is skipped when `at` is given and the `'end'` guard exists only in `declare`. `declaredEnd` is `Infinity`. After `clock.duration = Infinity` (accepted by `checkDuration`), `handle.reset()` → `opening()` → `RangeError: a run that never ends has no 'end' to start at`. `reset` is documented as always allowed. Without a recorded `duration`, `reset` works until something makes the run endless.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: line
- cause: 'end' guard checked in declare only, not createClock's reopen path
- confidence: sure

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
