## Live buffer retuning recalculates the entire playback history at the new rate
- where: packages/audio/src/testing/fakeSources.ts:103 (bufferEnd)
- scenario: Start a one-second graph sample at 1×, advance 500 ms, then write rate 2 with no ramp through the sample rate parameter in graph/sources.ts. The fake ends on the next advance because it computes a 500 ms lifetime from the original start. The remaining half second of material should take another 250 ms.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/fakeAudioContext.ts, packages/audio/src/testing/fakeNode.ts
- size: design
- cause: no accumulated playhead
- confidence: sure

## The same media element can be routed through two fake contexts
- where: packages/audio/src/testing/fakeAudioContext.ts:111 (createFakeAudioContext)
- scenario: Route an element through the first fake context, close that context, then pass the same element to a second context's createMediaElementSource. The second call succeeds even though the element already has an associated source and the API promises to reject that reuse.
- evidence: read
- severity: medium
- size: line
- cause: element ownership scoped to context
- confidence: sure

## A processor attached late renders history before it existed
- where: packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)
- scenario: Advance a fake context to one second, then create a worklet node and its processor. A note posted with an already-due timestamp is consumed at frame zero, and a short note can end on the first render even though it could only have begun at the current audio clock.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: processor cursor starts at zero regardless of attachment time
- confidence: sure

## A disposed processor keeps reporting its old voices as sounding
- where: packages/audio/src/testing/fakeProcessor.ts:40 (createFakeProcessor)
- scenario: Render a sustained note, dispose the engine so it posts dispose, then advance and render again. The mixer clears its voices without emitting ended replies, leaving the note in sounding() forever.
- evidence: read
- severity: medium
- size: line
- cause: shadow voice map ignores dispose
- confidence: sure

## Worklet harness rounds every partial pass up to 25 ms
- where: packages/audio/src/testing/workletHarness.ts:47 (run)
- scenario: run(30) advances 50 ms. A note due at 40 ms has already started when the caller expects to inspect state at 30 ms.
- evidence: read
- severity: medium
- size: line
- cause: full stall on the final partial pass
- confidence: sure

## Arming a second engine timer silently drops the first
- where: packages/audio/src/testing/workletHarness.ts:18 (workletHarness)
- scenario: With a scheduler pass pending, schedule an audio-time callback for a patch transition. The callback overwrites the pass and both calls return handle 1. Cancelling either can also remove the other, so wake may never run the scheduler.
- evidence: read
- severity: medium
- size: function
- cause: one shared timer slot and handle
- confidence: sure

## Engine options can detach the harness from the engine it drives
- where: packages/audio/src/testing/workletHarness.ts:21 (workletHarness)
- scenario: Pass a context through the accepted AudioEngineOptions. The engine uses that context while stall advances the harness's own context and the fake worklet is installed only on that separate context.
- evidence: read
- severity: medium
- size: design
- cause: unrestricted overrides of harness-owned options
- confidence: sure

## Restoring the worklet leaves the context's fake module loader installed
- where: packages/audio/src/testing/fakeWorklet.ts:65 (restore)
- scenario: Install the fake on a context with no audioWorklet, call _load(), then restore and reuse that context in an unsupported-worklet test. The context still has a loader that resolves successfully, even though its matching node constructor has been taken down. Restore also leaves an own AudioWorkletNode property with value undefined when that global was originally absent.
- evidence: read
- severity: medium
- size: function
- cause: incomplete restoration of installed properties
- confidence: sure

## A prototype-named input disappears from the graph test node's own ports
- where: packages/audio/src/testing/graphHarness.ts:24 (testNode)
- scenario: Give testNode the named port "__proto__". The gain becomes the input object's prototype, so Object.values misses it during dispose and its connection to the output survives.
- evidence: read
- severity: low
- size: line
- cause: plain object assignment with arbitrary port names
- confidence: sure

## The centroid leaves DC power out of the weighted mean
- where: packages/audio/src/testing/spectrum.ts:86 (centroid)
- scenario: A measured spectrum has power 9 at DC and power 1 at 100 Hz. The reported power-weighted mean is 100 Hz instead of 10 Hz because the denominator omits DC. A steady offset also leaks through the Hann window into bin 1, making a constant waveform appear to have a nonzero centroid inflated by the missing DC weight.
- evidence: read
- severity: low
- size: line
- cause: centroid accumulation starts at bin one
- confidence: sure

## Peak detection drops a tone in the final represented bin
- where: packages/audio/src/testing/spectrum.ts:96 (peaks)
- scenario: Measure a bin-centered tone one bin below Nyquist with powerSpectrum. Its strongest bin is the last represented bin, but peaks cannot return it even if it exceeds its only represented neighbor.
- evidence: read
- severity: low
- size: function
- cause: final bin excluded from peak search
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
