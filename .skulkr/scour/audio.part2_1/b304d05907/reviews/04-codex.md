## A microtask continuation can keep the scheduler from yielding to the browser
- where: packages/audio/src/scheduler.ts:194 (flush)
- scenario: A scheduled callback defers its next booking through a resolved promise, for example to wait for cached data, then schedules the next callback at now. Each continuation runs after flushing has reset to zero, so each booking opens a fresh microtask flush. Repeating this can starve rendering and timer tasks indefinitely even though the scheduler bounds immediate callback rebooking.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: flush depth tracks the synchronous call stack only
- confidence: sure

## A mood set after an unbooked bar line can apply to that already-started bar
- where: packages/audio/src/score.ts:139 (createScore beforeStep)
- scenario: Play dread at 60 BPM and let the timer stall after booking the last step of bar 0. At 4,050 ms, after bar 1's 4,000 ms line but before its callback runs, set the mood to wonder. The delayed step is only 50 ms late, so the player retains its 4,000 ms time and books bar 1 with wonder. The documented first eligible line still ahead is bar 2.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: later bars read the latest mood without checking when it was set
- confidence: sure

## A future restart reports bar zero before the score books it
- where: packages/audio/src/score.ts:161 (createScore start)
- scenario: Play through bar 2, stop, select a different mood, and restart ten seconds in the future. Immediately state() reports the new run's bar 0 even though onBar has not reported it and bar 2 is still the most recently booked bar. This also exposes a provisional mood that a call to setMood can replace before bar 0 is booked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial run state doubles as the last booked state
- confidence: sure

## A load started by a fetch abort handler is discarded by the same clear
- where: packages/audio/src/soundCache.ts:118 (createSoundCache clear)
- scenario: Supply a fetch adapter that retries through cache.load from its abort listener, such as a loader reopening the current asset after eviction. Abort dispatch is synchronous. At that point a reload of the same URL still joins the old in-flight task and rejects, while a load of a different URL receives the already aborted signal. A load begun by the clear notification should use the new cache generation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort dispatch precedes replacement of the controller and clearing of the indexes
- confidence: sure

## A scheduled async callback's rejection bypasses callback error handling
- where: packages/audio/src/scheduler.ts:106 (fireBatch)
- scenario: Schedule an async callback that awaits a sound load and then plays it. If the load rejects, the callback returns a rejected promise that fireBatch discards, producing an unhandled rejection instead of the scheduler's callback error report. An async onLate callback has the same gap. Both callbacks typecheck against the current signatures.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous exception handling discards callback return values
- confidence: sure

## A synchronous fetch adapter can start a duplicate fetch before deduplication takes effect
- where: packages/audio/src/soundCache.ts:88 (createSoundCache load)
- scenario: Supply a fetch adapter that synchronously dispatches a request-start event and then calls fetch. A listener starts loading the same sound in response to the first request-start event. The nested load sees no in-flight task and starts a second fetch. When both decode, each load returns a different handle for the same URL, and freeing either one deletes the URL lookup even if it points to the other handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fetch adapter runs before the in-flight task is published
- confidence: sure

## A stall over bar zero loses a cue change made before the score began
- where: packages/audio/src/score.ts:141 (createScore beforeStep)
- scenario: Start a dread score for a future time, then set it to urgency before bar 0 is booked or its line passes. Stall scheduling through the first two bars. The first bar booked uses urgency, but stateAt compares it to the provisional dread state from start and reports cueBar 0. Bar 0 was already assigned urgency, so bar 2 should report cueBar 2 and include the bass layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipped first bar uses the provisional start cue as its predecessor
- confidence: sure

## Suppressing the pulse also suppresses the requested plucked articulation
- where: packages/audio/src/scoreBar.ts:97 (scoreBar)
- scenario: Take the investigation settings returned by resolveScoreMood and set density to 0 to write a single plucked chord per bar. The early return gives the chord a sustain of 1 for the entire bar and omits the pluck decay. The density option should remove the repeated onsets while the articulation option still shapes the chord's onset and decay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the unpulsed path bypasses articulation envelope selection
- confidence: sure

## Partial gain documentation promises signed normalization that the synth does not perform
- where: packages/audio/src/synthVoice.ts:122 (resolvePartials)
- scenario: Give an inharmonic note gains 1 and -0.5 to invert the phase of its second partial. The effective gains are two thirds and negative one third, summing to one third. The documented sum of 1 is the sum of magnitudes. The magnitude rule maintains peak headroom for signed gains and is the rule callers need when choosing partial levels.
- evidence: read
- severity: low
- fix: packages/audio/src/types.ts
- size: line
- cause: documentation omits the absolute value used in normalization
- confidence: sure

## Files read

packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 9 findings, files read: 11 -->
