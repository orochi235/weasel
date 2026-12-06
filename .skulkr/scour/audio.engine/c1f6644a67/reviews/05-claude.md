## A fade that ends synchronously inside `afterRamp` leaves the pump holding a stale cancel, so `stop()` misses the next fade
- where: packages/audio/src/insertPump.ts:47 (pump)
- scenario: `fade()` returns a positive `ms` below 0.001 (e.g. `insertFadeMs: 0.0005`, which `checkSpan` accepts) on a running context. `afterRamp` → `atAudioTime` sees `left ≤ 1e-6` and calls the callback synchronously, before `afterRamp` returns. The callback sets `cancel = null`, `busy = false`, runs `finish()`, then calls `pump()` again, which can start the next step's fade and store *its* cancel in `cancel`. Control then returns to the outer `cancel = afterRamp(...)`, which overwrites that cancel with the first, already-spent one. A later `stop()` (bus graph or engine dispose) then calls the spent cancel, and the live fade's timer still fires: `finish()` runs on a route `dispose()` has already dropped. The fix is to assign `cancel` before the callback can run, or to check `busy` after `afterRamp` returns.
- evidence: read
- severity: low
- fix: packages/audio/src/insertPump.ts
- size: function
- cause: assigning the cancel after a call that can re-enter
- confidence: likely

## `biquadCoefficients` clamps frequency into (0, Nyquist), so its answer at 0 Hz and at or above Nyquist disagrees with the node
- where: packages/audio/src/biquad.ts:30 (biquadCoefficients)
- scenario: `biquadCoefficients('lowpass', 0, 48000)` clamps to 1e-3 Hz. Every lowpass has unity gain at DC (H(1) = 1), so `biquadResponseDb` reports 0 dB at low frequencies, where a `BiquadFilterNode` set to frequency 0 outputs silence (browsers special-case f = 0 to all-zero coefficients). At `frequency ≥ sampleRate/2`, a node's lowpass passes everything flat, but the clamp to 0.4999·fs gives a filter with a double pole next to z = −1 and a resonant peak near Nyquist. Highpass, shelves and peaking have the same kind of mismatch at both ends. A sweep, or a UI drawing the response curve of a filter driven to either end, shows a curve the node does not produce. The doc promises "the coefficients a `BiquadFilterNode` … runs".
- evidence: read
- severity: low
- size: function
- cause: clamping in place of the node's edge cases
- confidence: likely

## `envelopePoints` with a negative gate returns points out of time order with a negative level, which `envelopeLevel` reports as 0
- where: packages/audio/src/envelope.ts:66 (envelopePoints)
- scenario: `envelopePoints(resolveEnvelope({ attack: 5 }), -1)` returns `[{at:0,value:0},{at:-1,value:-0.2},{at:29,value:0}]`. The second point is earlier than the first and has a negative level (`heldLevel` gives t/attack for a negative t). Scheduling those as ramps throws, or goes backward in time. `envelopeLevel(e, t, -1)` clamps the same case to `max(0, …)`, so the two exported functions answer one input two ways. The engine's own callers validate the duration with `checkSpan`, but both functions are public exports and neither clamps nor rejects a gate below 0.
- evidence: read
- severity: low
- size: line
- cause: gate not clamped to ≥ 0
- confidence: sure

## Files read
packages/audio/src/analyser.ts
packages/audio/src/audioTime.ts
packages/audio/src/biquad.ts
packages/audio/src/buses.ts
packages/audio/src/createAudioEngine.ts
packages/audio/src/effects.ts
packages/audio/src/envelope.ts
packages/audio/src/impulse.ts
packages/audio/src/index.ts
packages/audio/src/insertPlan.ts
packages/audio/src/insertPump.ts

<!-- done: 3 findings, files read: 11 -->
