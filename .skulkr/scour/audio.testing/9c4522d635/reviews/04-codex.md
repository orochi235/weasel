## Media elements can be routed a second time through a different fake context
- where: packages/audio/src/testing/fakeAudioContext.ts:156 (createFakeAudioContext)
- scenario: Route a media element, close the context, and reuse the element with a fresh context. The second context has an empty routing set and creates another source, despite the fake's documented one-routing-per-element rule.
- evidence: read
- severity: medium
- size: line
- cause: element routing tracked per context
- confidence: sure

## Sources started in the past can end immediately
- where: packages/audio/src/testing/fakeSources.ts:50 (createFakeBufferSource)
- scenario: At context time 5 seconds, start a one-second buffer with explicit when=0. The next advance ends it because bufferEnd adds its duration to 0, whereas the buffer should play for one second starting now.
- evidence: read
- severity: medium
- size: function
- cause: requested start time used as effective start time
- confidence: sure

## Mid-playback rate changes retroactively change the buffer's elapsed playback
- where: packages/audio/src/testing/fakeSources.ts:97 (bufferEnd)
- scenario: Play a ten-second buffer at rate 1, advance four seconds, then call the voice's setRate(2). The fake ends at context time 5 because it applies rate 2 from the start. Four seconds of audio have already played, so the remaining six should take three seconds and end at time 7.
- evidence: read
- severity: medium
- size: design
- cause: source position recomputed from current rate and original start
- confidence: sure

## Disposing the mixer leaves voices counted as sounding
- where: packages/audio/src/testing/fakeProcessor.ts:40 (createFakeProcessor)
- scenario: Start a held worklet note, render until it is sounding, dispose the engine and advance again. The processor consumes the dispose message and the mixer clears its voices without emitting ended IDs. sounding() still lists the disposed note.
- evidence: read
- severity: medium
- size: line
- cause: voice tracking ignores mixer disposal
- confidence: sure

## A processor created on an advanced clock renders from time zero
- where: packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)
- scenario: Advance a fake context to one second, attach a processor with a note already posted for immediate playback, then advance another quantum. The new processor consumes the note at frame zero and may already report it ended. Its documented starting position is the current context clock.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: render cursor initialized independently of context time
- confidence: sure

## A second worklet harness timer can replace or cancel the scheduler pass
- where: packages/audio/src/testing/workletHarness.ts:18 (workletHarness)
- scenario: With the scheduler's timer armed, trigger an insert crossfade that also uses the engine timer pair. The fade replaces the pending scheduler callback, and clearing either timer clears the same slot. Waking can therefore omit the scheduler pass altogether.
- evidence: read
- severity: medium
- size: function
- cause: shared callback slot and handle for independent timers
- confidence: sure

## A partial run advances the clock by a full pass
- where: packages/audio/src/testing/workletHarness.ts:47 (workletHarness)
- scenario: Call run(30) to observe a note booked at 40 ms before it starts. Two stall(25) calls advance the clock to 50 ms, so the note can already be sounding.
- evidence: read
- severity: medium
- size: line
- cause: final pass ignores remaining duration
- confidence: sure

## Engine options can bypass the infrastructure owned by the worklet harness
- where: packages/audio/src/testing/workletHarness.ts:21 (workletHarness)
- scenario: Pass synthVoices: 'nodes' through the accepted AudioEngineOptions type. The harness silently starts a node engine, so after playing a note and advancing, processor() returns null despite its non-null return type. Supplying context or timer options can similarly separate the engine from the harness clock or wake callback.
- evidence: read
- severity: medium
- size: design
- cause: overrides include harness-owned options
- confidence: sure

## Worklet restore leaves the fake module loader installed on the context
- where: packages/audio/src/testing/fakeWorklet.ts:65 (installFakeWorklet)
- scenario: Install the fake on a fresh context, load its module, restore, then reuse the context for a worklet fallback test. The context still has the fake audioWorklet loader, which reports a successful load even though the fake node constructor has been restored away.
- evidence: read
- severity: medium
- size: function
- cause: cleanup restores globals but omits the context property
- confidence: sure

## Worker restore leaves URL methods present in environments where they started absent
- where: packages/audio/src/testing/fakeWorker.ts:82 (stubWorkerGlobals)
- scenario: Install the stub in a test environment where URL.createObjectURL and URL.revokeObjectURL are absent, then restore it. The missing methods become own properties set to undefined, so subsequent tests checking presence with the in operator see a different environment.
- evidence: read
- severity: low
- size: function
- cause: method values saved without property descriptors
- confidence: sure

## The spectral centroid excludes DC power
- where: packages/audio/src/testing/spectrum.ts:86 (centroid)
- scenario: Measure a signal with DC bias and an audible component, such as a biased sine. The bias's zero-frequency bin should contribute power to the denominator of the documented power-weighted mean, but the loop drops it and reports a higher frequency.
- evidence: read
- severity: low
- size: line
- cause: weighted mean starts at bin one
- confidence: sure

## Files read
packages/audio/src/testing/engineHarness.ts
packages/audio/src/testing/fakeAnalyser.ts
packages/audio/src/testing/fakeAudioContext.ts
packages/audio/src/testing/fakeMediaElement.ts
packages/audio/src/testing/fakeNode.ts
packages/audio/src/testing/fakeProcessor.ts
packages/audio/src/testing/fakeSources.ts
packages/audio/src/testing/fakeTimers.ts
packages/audio/src/testing/fakeWorker.ts
packages/audio/src/testing/fakeWorklet.ts
packages/audio/src/testing/graphHarness.ts
packages/audio/src/testing/graphWalk.ts
packages/audio/src/testing/renderEngine.ts
packages/audio/src/testing/spectrum.ts
packages/audio/src/testing/worklet.ts
packages/audio/src/testing/workletHarness.ts
<!-- done: 11 findings, files read: 16 -->
