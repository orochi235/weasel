# Findings: audio_3

## `clear()` during an in-flight `load` leaves the late buffer cached after the clear
- where: packages/audio/src/soundCache.ts:52 (createSoundCache, load task / clear)
- scenario: `cache.load('a.mp3')` is pending, then `cache.clear()` runs (e.g. a teardown that frees every sound). The fetch then resolves and the task calls `store` and `byUrl.set`/`urlById.set`. The buffer is cached again right after `clear`. A later `load('a.mp3')` returns that handle, and the decoded buffer stays held until another `clear`. `clear` also leaves `inflight` alone, so a `load` of the same url made after the clear joins the fetch the clear was meant to drop. The fix is for `clear` to bump a generation, so a task that finishes after a clear does not enter its result in `byUrl`/`urlById`/`buffers`.
- evidence: read
- severity: low
- size: function
- cause: in-flight loads not invalidated by clear
- confidence: sure

## A mood missing an axis slips past `checkScoreMood` and resolves to NaN settings
- where: packages/audio/src/scoreMood.ts:56 (checkScoreMood)
- scenario: a JS caller, or a cast object, passes `setMood({ valence: 0.5, tension: 0.2 })` with no `urgency`. `Number.isNaN(undefined)` is false, so the check passes. `clamp(undefined, 0, 1)` is then NaN, and `resolveScoreMood` gives `tempo: NaN`, `attack: NaN` and so on. The failure surfaces bars later, as the pattern player's `setTempo` or `playNote` throwing on every step. It should throw the documented `RangeError` at `setMood`. The fix is to test `!Number.isFinite(x) && !(x === Infinity || x === -Infinity)`, or `typeof x !== 'number' || Number.isNaN(x)`.
- evidence: read
- severity: low
- size: line
- cause: NaN check misses undefined
- confidence: sure

## A worker error re-arms every pending timer for its full delay, not the time left
- where: packages/audio/src/tickTimer.ts:94 (createTickTimer, worker 'error' listener)
- scenario: a worker that loaded and has been running throws or fails later. Timers it had been counting for some time are re-armed with `after(p.ms, …)`, so each one fires its full delay late on top of the time already waited. The scheduler's pass then runs late by up to one whole interval. A CSP refusal at load, the case the comment names, is unaffected. The fix is to record the booking time in `Pending` and re-arm with `max(0, ms - elapsed)`.
- evidence: read
- severity: low
- size: function
- cause: remaining time not tracked
- confidence: likely

## A filter with no `frequency` passes `checkShaping` and throws when the note comes due
- where: packages/audio/src/synthVoice.ts:125 (checkShaping) → synthVoice.ts:195 (voiceFilter)
- scenario: a JS caller writes `playNote({ pitch, filter: { type: 'highpass', Q: 4 } })` with no `frequency`. `checkFinite` accepts undefined, so the call returns a handle. When the voice starts, `node.frequency.setValueAtTime(undefined, t0)` throws a TypeError inside `starter.start`, and the voice drops as `failed`. The doc promises the throw at the call ("checked at the call rather than when it comes due"). Requiring a number here would fix it.
- evidence: read
- severity: low
- fix: packages/audio/src/synthVoice.ts
- size: line
- cause: optional check on a required field
- confidence: sure

## Files read
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 4 findings, files read: 9 -->
