## A media element can be routed again by switching fake contexts
- where: packages/audio/src/testing/fakeAudioContext.ts:111 (createFakeAudioContext)
- scenario: Route a fake media element through one context, disconnect its source, then route the same element through a replacement context. The second context accepts it despite the documented one-source-per-element restriction.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/fakeAudioContext.ts
- size: line
- cause: context-local routing registry
- confidence: sure

## Processor disposal leaves voices sounding in the harness
- where: packages/audio/src/testing/fakeProcessor.ts:43 (createFakeProcessor)
- scenario: Start a sustained worklet note, render until it sounds, then dispose the engine and render again. The mixer clears its voices without emitting ended IDs, so sounding() keeps reporting the disposed voice.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/fakeProcessor.ts
- size: function
- cause: disposal clears the mixer but leaves the tracking map populated
- confidence: sure

## A processor created late renders notes through elapsed audio time
- where: packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)
- scenario: Advance the context by a second before attaching the processor to a node with an already-due short note. The first render feeds the note to the mixer at frame zero and can end it before reaching the current clock. The real processor receives it at the current frame and plays its duration from there.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: render cursor always starts at zero
- confidence: sure

## Restoring a fake worklet leaves its context patched
- where: packages/audio/src/testing/fakeWorklet.ts:65 (installFakeWorklet)
- scenario: Install the fake on a context and restore it before loading. The context still exposes an addModule that returns the old unresolved promise. On a reused context a later call can hang instead of seeing the original worklet capability. In Node, restore also leaves an own AudioWorkletNode property when it was originally absent.
- evidence: read
- severity: low
- fix: packages/audio/src/testing/fakeWorklet.ts
- size: function
- cause: incomplete restoration of patched properties
- confidence: sure

## Worklet harness timers overwrite each other
- where: packages/audio/src/testing/workletHarness.ts:18 (workletHarness)
- scenario: Schedule an insert fade while the scheduler pass is armed. Both use the injected timer pair and get handle 1, so the fade overwrites the scheduler callback. Clearing either timer also clears the other. Both timers should be independently armed and cancellable.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: one callback slot for all engine timers
- confidence: sure

## Worklet harness rounds every run up to a whole pass
- where: packages/audio/src/testing/workletHarness.ts:47 (run)
- scenario: Call run(30) on the running harness. It advances the context by 50 ms, so voices scheduled in the extra 20 ms can start or end before the test inspects them.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: line
- cause: untrimmed final pass
- confidence: sure

## Worklet harness options can bypass its fake context and clock
- where: packages/audio/src/testing/workletHarness.ts:21 (workletHarness)
- scenario: Pass { synthVoices: 'nodes' }, a valid AudioEngineOptions object. The harness resolves with a node engine, and processor() still returns null after playing and rendering a note despite its declared return type. Passing a context or timer pair similarly replaces the harness infrastructure. The harness should own these options or reject such overrides.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: design
- cause: unrestricted overrides of harness dependencies
- confidence: sure

## Failed harness setup leaves the global worklet stubs installed
- where: packages/audio/src/testing/workletHarness.ts:14 (workletHarness)
- scenario: Test rejection of workletHarness({ voiceLimit: 0 }). Engine validation rejects after globals are patched, before the caller receives restore. Later tests can inherit the fake constructor bound to the failed harness.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: setup has no failure cleanup
- confidence: sure

## Fake buffer sources apply a retune retroactively
- where: packages/audio/src/testing/fakeSources.ts:97 (bufferEnd)
- scenario: Start a one-second buffer at 1x, advance 500 ms, then change rate to 2x through the engine's voice controls and advance again. The fake treats the source as already due at 500 ms. The real source has half the buffer left at the retune and finishes at 750 ms.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/fakeAudioContext.ts, packages/audio/src/testing/fakeNode.ts
- size: design
- cause: duration recomputed from start using only the current rate
- confidence: sure

## Spectral centroid omits DC power from its denominator
- where: packages/audio/src/testing/spectrum.ts:86 (centroid)
- scenario: Measure a spectrum with equal power at 0 and 100 Hz, as can occur for a biased signal. The helper reports 100 Hz where the documented power-weighted mean is 50 Hz.
- evidence: read
- severity: low
- fix: packages/audio/src/testing/spectrum.ts
- size: line
- cause: first bin skipped in both sums
- confidence: sure

## Peak detection drops the highest represented frequency bin
- where: packages/audio/src/testing/spectrum.ts:96 (peaks)
- scenario: Analyze a bin-centered 23,976.5625 Hz tone at 48 kHz with the default FFT size. The tone's strongest bin is the last represented bin, which is never tested, even though it exceeds its adjacent bin.
- evidence: read
- severity: low
- fix: packages/audio/src/testing/spectrum.ts
- size: function
- cause: endpoint bins excluded from peak detection
- confidence: sure

## A short nonzero audio clip is reported as an all-zero spectrum
- where: packages/audio/src/testing/spectrum.ts:52 (powerSpectrum)
- scenario: Measure a 25 ms clip at 48 kHz with the default window. No 2048-sample frame fits, so every band looks silent regardless of the samples. The helper should reject insufficient data or measure a partial frame.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/spectrum.ts
- size: function
- cause: zero-frame result returned as a valid measurement
- confidence: sure

## Duplicate graph fixture port names leave a connected input behind
- where: packages/audio/src/testing/graphHarness.ts:25 (testNode)
- scenario: Build a fixture with ['in', 'in'], for example by concatenating default and custom port names. The second gain overwrites the first in inputs, but output.connectedFrom still holds both. Disposing only disconnects the second gain, leaving an incoming edge behind.
- evidence: read
- severity: low
- fix: packages/audio/src/testing/graphHarness.ts
- size: line
- cause: duplicate key overwrites an already connected gain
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

<!-- done: 13 findings, files read: 16 -->
