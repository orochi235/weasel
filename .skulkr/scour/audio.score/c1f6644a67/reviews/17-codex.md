## Editing a returned score state can corrupt the active mood or bar bookkeeping
- where: packages/audio/src/score.ts:119 (createScore)
- scenario: A UI gets state() and edits its mood object before passing it to setMood. The edit already reached the internal target, bypassing validation, and an onBar callback can likewise mutate current.bar or current.cue before the next boundary computes cueBar.
- evidence: read
- severity: medium
- fix: packages/audio/src/score.ts
- size: function
- cause: live mutable state escapes through state and onBar
- confidence: sure

## The layer setting can request a fifth layer the bar never plays
- where: packages/audio/src/scoreBar.ts:92 (scoreBar)
- scenario: A pulsed mood with tension 1 resolves to five layers. At cue bar 8 the calculated count reaches five, but the events are identical to cue bar 6, when the fourth layer arrived.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreMood.ts, packages/audio/src/scoreBar.ts
- size: design
- cause: the resolver and event writer disagree on the maximum layer count
- confidence: sure

## Editing one plucked event changes envelopes in later score bars
- where: packages/audio/src/scoreBar.ts:98 (scoreBar)
- scenario: A caller gets a plucked bar and edits the first event's envelope attack to customize that event. The edit changes other plucked events in the same result and every subsequent plucked bar, including bars made by another score with the same arguments as before.
- evidence: read
- severity: medium
- fix: packages/audio/src/scoreBar.ts
- size: line
- cause: mutable event envelopes alias a module constant
- confidence: sure

## Stream options accept CORS configuration on a path that discards it
- where: packages/audio/src/streamStarter.ts:81 (createStreamStarters)
- scenario: A caller streams a cross-origin URL with crossOrigin set to anonymous, then changes its media variable to an HTMLAudioElement with that URL and keeps the same options. Both calls typecheck, but the element path silently ignores the option and a request made without CORS can produce silence in the graph. The option is documented as URL-only and should be restricted to that overload.
- evidence: read
- severity: low
- fix: packages/audio/src/types.ts, packages/audio/src/createAudioEngine.ts
- size: design
- cause: both media variants share the URL-only option
- confidence: sure

## Updating a reusable glide object can break a previously scheduled note
- where: packages/audio/src/synthStarters.ts:79 (noteOscillators)
- scenario: A caller schedules a future note using a patch with a glide, then sets patch.glide to undefined before scheduling the next note with that patch. The first note retains its resolved glide target but reads the now-missing glide to get its duration and curve at start, causing a TypeError.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthStarters.ts, packages/audio/src/synthVoice.ts
- size: function
- cause: booked notes mix captured pitch values with live patch fields
- confidence: sure

## Early release removes the active envelope ramp
- where: packages/audio/src/synthVoice.ts:183 (envelopeOnParam)
- scenario: Release a note halfway through a slow linear attack. Canceling the future ramp endpoint and inserting a set-value event at release removes the ramp across that interval from the automation timeline. The transition into release can jump from the prior breakpoint to the computed midpoint instead of preserving the attack up to note-off. The filter envelope uses the same path.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthVoice.ts
- size: function
- cause: cancelScheduledValues removes a ramp that crosses note-off
- confidence: sure

## Making the loop seam continuous adds a slow offset to white noise
- where: packages/audio/src/synthVoice.ts:49 (noiseSamples)
- scenario: Generating the built-in two-second white noise loop subtracts a ramp whose amplitude is the difference between two independent white samples. Removing the global mean leaves a slow offset across the loop, and the subsequent RMS normalization counts that offset as white-noise energy.
- evidence: read
- severity: low
- fix: packages/audio/src/synthVoice.ts
- size: function
- cause: seam correction shifts the entire buffer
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

<!-- done: 7 findings, files read: 9 -->
