## Mutating a reported mood changes later bars without calling setMood
- where: packages/audio/src/score.ts:118 (createScore)
- scenario: A consumer retrieves state() and adjusts its mood. That object is also the current target, so the next bar uses the edits and previously reported states appear to change. The same alias is exposed through onBar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutable internal state escapes through public snapshots
- confidence: sure

## Editing a returned plucked event changes future scoreBar results
- where: packages/audio/src/scoreBar.ts:94 (scoreBar)
- scenario: A consumer makes a variation by setting the release of a returned plucked note's envelope. This mutates PLUCK, so an independent call with the same arguments returns the altered release, even for another score.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared mutable envelope escapes through returned notes
- confidence: sure

## The mood resolver promises a fifth layer the bar writer never adds
- where: packages/audio/src/scoreMood.ts:141 (resolveScoreMood)
- scenario: A pulsed mood with tension 1 reports five layers. After eight bars of buildup, scoreBar still emits the same four layers it emitted after six bars.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreBar.ts
- size: design
- cause: resolver and bar writer disagree on the layer count
- confidence: sure

## A stalled sustained score can go silent until the next bar
- where: packages/audio/src/score.ts:87 (createScore)
- scenario: A score starts in wonder with a start time two sixteenths in the past, or its scheduler stalls across a bar line and resumes on an interior step. The player skips step zero, which holds every note in the sustained bar. onBar reports the new cue at the resumed step, but none of its notes sound until the next bar. The held chord should resume for the remainder of the reported bar.
- evidence: read
- severity: medium
- fix: packages/audio/src/scoreBar.ts
- size: function
- cause: bar recovery regenerates events at skipped steps
- confidence: sure

## Editing a built-in cue changes cue classification globally
- where: packages/audio/src/scoreMood.ts:26 (SCORE_CUES)
- scenario: A cue editor uses the exported wonder mood as the initial object for its sliders. Editing that object's valence also moves the built-in reference point used by every readScoreCue call, including calls from unrelated scores. The array is readonly, but its public element and mood types permit these writes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutable reference points exposed as public presets
- confidence: sure

## A finished stream retains its engine through a caller-owned element
- where: packages/audio/src/streamStarter.ts:127 (restream)
- scenario: A page owns an audio element and shares one AudioContext across engines. It streams the element through a temporary engine, disposes that engine, and keeps the element for its controls. The context's streaming map retains the stopped VoiceHandle, whose methods close over the engine's voice operations. The handle remains reachable until the element dies or another stream replaces it, even after teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current-stream entry is only replaced, never removed
- confidence: sure

## Releasing during attack or decay removes the ramp up to the release
- where: packages/audio/src/synthVoice.ts:183 (envelopeOnParam)
- scenario: Release a held note halfway through a slow attack. cancelScheduledValues removes the ramp endpoint after the release time, and setValueAtTime inserts a step at the computed half level. A linear ramp in progress is canceled rather than held at its interpolated level, so the gain can jump at note-off. The filter envelope uses the same sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canceling a ramp endpoint and replacing it with a step
- confidence: sure

## Reusing a scheduled note's options can make it throw when it starts
- where: packages/audio/src/synthStarters.ts:79 (noteOscillators)
- scenario: An editor schedules a note with a glide, clears the optional glide field on its draft, and schedules another note. The first note keeps the resolved glide target but rereads the now-absent glide for its duration and curve, throwing when the scheduler starts it. Booking should capture the validated note settings together.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthVoice.ts
- size: function
- cause: mixes booking-time resolution with start-time reads of mutable options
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

<!-- done: 8 findings, files read: 9 -->
