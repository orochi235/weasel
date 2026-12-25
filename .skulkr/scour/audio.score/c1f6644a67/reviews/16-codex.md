## Editing a score reading changes subsequent playback
- where: packages/audio/src/score.ts:69 (createScore)
- scenario: An onBar callback rounds state.mood.urgency to zero for presentation. The reading shares the target object, so score.mood() immediately reports zero and the next bar slows down without a setMood call. Editing a reading should leave the target and subsequent playback intact.
- evidence: read
- severity: medium
- size: function
- cause: score observations expose live state
- confidence: sure

## A resolved score can promise five layers while the bar supplies four
- where: packages/audio/src/scoreMood.ts:141 (resolveScoreMood)
- scenario: With tension 1 and urgency 1, the score exposes layers 5 to a consumer showing its build. By cue bar 8 the cap reaches five, but scoreBar has only four layers, so the advertised stage never arrives.
- evidence: read
- severity: low
- size: line
- cause: layer count exceeds implemented layers
- confidence: sure

## Editing one plucked event changes the envelopes of later bars
- where: packages/audio/src/scoreBar.ts:95 (scoreBar)
- scenario: A caller gets urgency bar events from scoreBar and changes events[0].envelope!.attack to soften a hit. All plucked hits sharing that envelope change, and an independent scoreBar call later inherits the changed attack. The edit should affect the selected event only.
- evidence: read
- severity: medium
- size: line
- cause: returned events alias a module-level envelope
- confidence: sure

## Reusing synth options rewrites a previously booked native voice
- where: packages/audio/src/synthStarters.ts:122 (createSynthStarters)
- scenario: A sequencer books a note for one second ahead with a reusable patch, then changes its envelope attack or duration to book the next note. The native starter reads the changed patch at start while holding the original resolved pitch and glide target. The worklet starter snapshots the patch at booking, so the same sequence plays differently with the two backends.
- evidence: read
- severity: medium
- size: function
- cause: native starters retain caller-owned patch objects
- confidence: sure

## Ended streams retain their voice and engine through a reused media element
- where: packages/audio/src/streamStarter.ts:127 (restream)
- scenario: A page retains its audio element and a shared AudioContext after stopping a stream and disposing its engine. The shared streaming map still holds the last VoiceHandle, whose methods close over engine voice operations and the old voice. The entry should be removed on teardown while the reusable source node stays available.
- evidence: read
- severity: medium
- size: function
- cause: stream ownership is replaced on start but never cleared on end
- confidence: sure

## The worker timer adds worker startup time to its requested delay
- where: packages/audio/src/tickTimer.ts:19 (createTickTimer)
- scenario: A scheduler books a 25 ms tick immediately after creating the worker. If cold worker startup or worker message dispatch takes 40 ms, the worker waits another 25 ms. The fallback already subtracts time since booking, so the same timer due during a slow startup is handled immediately on fallback and delayed again on the successful worker path.
- evidence: read
- severity: medium
- size: function
- cause: worker messages carry relative delays without booking deadlines
- confidence: sure

## Matching the noise loop endpoints injects a slow ramp into white noise
- where: packages/audio/src/synthVoice.ts:52 (noiseSamples)
- scenario: Playing white noise uses the ordinary two-second loop. The random difference between its first and last samples is removed by applying a ramp to every sample, which injects a correlated low-frequency component into the entire loop. Mean removal and RMS normalization preserve that component. Smoothing the join should preserve the white spectrum away from the join.
- evidence: read
- severity: low
- size: function
- cause: endpoint correction detrends the entire buffer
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
