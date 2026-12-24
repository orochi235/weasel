## The fake processor replays audio time before its node existed
- where: packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)
- scenario: Start a fake processor on a node created after a minute of running audio. Even with an empty port, the next render runs about 22,500 historical quanta from before the node existed. A processor should render only from the node's creation onward.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts, packages/audio/src/testing/fakeWorklet.ts
- size: function
- cause: processor frame starts at zero regardless of node creation time
- confidence: sure

## A partial final worklet pass advances a full 25 ms
- where: packages/audio/src/testing/workletHarness.ts:47 (workletHarness)
- scenario: On a running harness, run(30) advances the fake clock 50 ms and can deliver endings scheduled after 30 ms. The second step should advance 5 ms.
- evidence: read
- severity: medium
- size: line
- cause: fixed advance on the final iteration
- confidence: sure

## Restoring a fake worklet leaves the context using its fake loader
- where: packages/audio/src/testing/fakeWorklet.ts:35 (installFakeWorklet)
- scenario: Install and load a fake worklet, restore it, then reuse the context with a fresh engine. The context still advertises audioWorklet and resolves addModule even though the fake node constructor was removed. Restore should put back the context's original property too.
- evidence: read
- severity: low
- size: function
- cause: restore tracks globals but omits the patched context
- confidence: sure

## Creating another fake context permits routing the same media element twice
- where: packages/audio/src/testing/fakeAudioContext.ts:111 (createFakeAudioContext)
- scenario: Route one fake media element in one context, then pass the same element to createMediaElementSource on a second context. Both succeed, although the declared one-source-per-element rule applies to that element across contexts.
- evidence: read
- severity: medium
- size: line
- cause: the routing guard belongs to the context instead of the element
- confidence: sure

## Disposed worklet voices remain in the processor's sounding list
- where: packages/audio/src/testing/fakeProcessor.ts:40 (createFakeProcessor)
- scenario: Render a sustained note, dispose the engine, and advance one more quantum. The mixer processes dispose by dropping all voices without sending ended IDs, so sounding() still reports the old note and the tracking entry survives for the processor's lifetime.
- evidence: read
- severity: medium
- size: line
- cause: parallel voice bookkeeping ignores dispose
- confidence: sure

## A second engine timer overwrites the worklet harness scheduler
- where: packages/audio/src/testing/workletHarness.ts:18 (workletHarness)
- scenario: With the scheduler pass armed, trigger an insert fade that arms a cleanup timer. The cleanup replaces the scheduler callback and receives the same handle. Waking or cancelling the cleanup can lose the scheduler pass, although both timers should remain independently armed.
- evidence: read
- severity: medium
- size: function
- cause: all engine timers share one callback and handle
- confidence: sure

## Engine options can detach the worklet harness from its own engine
- where: packages/audio/src/testing/workletHarness.ts:21 (workletHarness)
- scenario: Pass synthVoices: 'node' as an AudioEngineOptions override. Unlock succeeds, but the harness never finds a worklet node and processor() returns null despite its non-null assertion. Passing an external context likewise leaves stall() advancing a different clock. Harness-owned options should be excluded from overrides.
- evidence: read
- severity: medium
- size: design
- cause: unrestricted overrides replace harness-owned dependencies
- confidence: sure

## The graph test node loses an input named __proto__
- where: packages/audio/src/testing/graphHarness.ts:24 (testNode)
- scenario: Use testNode(ctx, ['__proto__']) to exercise the port name already covered by graph/sources.shrunk.test.ts. Assigning the gain sets the input table's prototype, so graph validation sees no own port and disposal skips disconnecting its gain.
- evidence: read
- severity: low
- size: line
- cause: input table inherits the __proto__ setter
- confidence: sure

## The spectral centroid ignores power at zero frequency
- where: packages/audio/src/testing/spectrum.ts:86 (centroid)
- scenario: A spectrum with equal power at DC and 100 Hz has a power-weighted mean of 50 Hz. centroid returns 100 Hz because it leaves DC out of the denominator.
- evidence: read
- severity: low
- size: line
- cause: summation starts at bin one despite including DC in the spectrum
- confidence: sure

## Peak detection drops tones in the highest represented bin
- where: packages/audio/src/testing/spectrum.ts:96 (peaks)
- scenario: A 48 kHz spectrum of a bin-centered 23,976.5625 Hz tone with a 2048-point window has its strongest bin at index 1023. peaks never examines that bin and misses the strongest tone.
- evidence: read
- severity: low
- size: function
- cause: peak scan requires a right neighbor even at the spectrum boundary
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

<!-- done: 10 findings, files read: 16 -->
