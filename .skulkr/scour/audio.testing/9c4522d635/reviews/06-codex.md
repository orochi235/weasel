## A buffer source can expire before it has played its full buffer when started late
- where: packages/audio/src/testing/fakeSources.ts:103 (bufferEnd)
- scenario: Advance a running context to 500 ms and start a one-second buffer with explicit when=0. The fake ends it at context time 1 s, although playback starts immediately at 500 ms and should end at 1.5 s. The scheduler explicitly preserves past timestamps for source.start().
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorded requested time doubles as the effective start time
- confidence: sure

## A second context accepts an already routed media element
- where: packages/audio/src/testing/fakeAudioContext.ts:111 (createFakeAudioContext)
- scenario: Route one fake media element through a context, disconnect it, and pass it to a second context's createMediaElementSource. The fake accepts it, although the element can only be associated with a source node once. Tests that replace an engine and reuse its element can therefore pass with an invalid browser call sequence.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: element association is scoped to each fake context
- confidence: sure

## A processor attached after time zero renders quanta from before its creation
- where: packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)
- scenario: Advance an empty harness by 500 ms, book its first worklet note, and advance again. The new processor consumes the note at frame zero and replays the preceding half-second, even though its contract says it starts at the present clock position. A note booked in the past can be rendered and end before the processor could actually have received it.
- evidence: read
- severity: medium
- fix: packages/audio/src/testing/workletHarness.ts
- size: function
- cause: frame cursor starts at zero and the harness attaches after advancing
- confidence: sure

## Disposed voices remain in the processor's sounding count
- where: packages/audio/src/testing/fakeProcessor.ts:43 (createFakeProcessor.render)
- scenario: Render a sustained note, dispose the engine, then advance and render the processor again. The mixer's dispose handler clears its voices without emitting ended IDs. The fake retains the old note in sounding(), and can retain even a disposed future note until its timestamp passes and then count it as sounding.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the independent start map ignores disposal
- confidence: sure

## Worklet harness run overshoots a partial final pass
- where: packages/audio/src/testing/workletHarness.ts:47 (run)
- scenario: Call run(30) on a fresh harness. It advances 50 ms, so a voice scheduled at 40 ms can already sound even though the caller only ran to 30 ms. Both stall and engineHarness.run already handle partial passes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hard-coded full pass for every iteration
- confidence: sure

## A fade timer can replace the worklet harness scheduler timer
- where: packages/audio/src/testing/workletHarness.ts:18 (workletHarness)
- scenario: Start the scheduler, then trigger an insert or graph transition that uses the engine's timer pair. Both timers receive handle 1 and the second callback replaces the pending scheduler callback. On wake the transition runs and the scheduler never gets its pass. Clearing either handle also clears the other.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one callback slot shared by independent timers
- confidence: sure

## Harness option overrides can detach the engine from the harness clock
- where: packages/audio/src/testing/workletHarness.ts:21 (workletHarness)
- scenario: Pass an AudioEngineOptions object with an existing context or custom timers. The options type permits it and the spread replaces the harness wiring. stall advances the unused fake clock or wake has no captured pass, so the fixture cannot drive the engine it returns.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixture-owned fields are accepted and spread last
- confidence: sure

## Failed worklet harness setup leaves the worklet globals installed
- where: packages/audio/src/testing/workletHarness.ts:14 (workletHarness)
- scenario: Try constructing a fixture with an invalid voice limit such as zero. If engine construction throws, setup rejects before returning restore and subsequent tests inherit the fake AudioWorkletNode and object URL functions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global installation precedes fallible setup without rollback
- confidence: sure

## Worklet restore leaves the context patched and creates absent global properties
- where: packages/audio/src/testing/fakeWorklet.ts:65 (restore)
- scenario: Install and restore on a plain fake context in an environment without AudioWorkletNode. The context still exposes the fake addModule, and AudioWorkletNode now exists as an own global property whose value is undefined. Reusing the context or detecting support by property presence observes changed state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: context property omitted and globals restored by value
- confidence: sure

## Worker restore leaves object URL methods present in environments that lack them
- where: packages/audio/src/testing/fakeWorker.ts:82 (restore)
- scenario: Stub a jsdom environment that lacks URL.createObjectURL and URL.revokeObjectURL, then restore. Both names remain present with undefined values, so a later test using property presence to decide whether to polyfill them can skip its polyfill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object URL properties restored by value
- confidence: sure

## Graph fixtures lose a port named __proto__
- where: packages/audio/src/testing/graphHarness.ts:24 (testNode)
- scenario: Create a fixture with ports ['__proto__']. Assigning the gain changes the dictionary prototype instead of creating an enumerable input. The fixture connects a gain that cannot be found through own-port enumeration and that its disposer skips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited prototype setter on the port dictionary
- confidence: sure

## Centroid drops the power in the zero-frequency bin
- where: packages/audio/src/testing/spectrum.ts:86 (centroid)
- scenario: Measure a spectrum with power 9 at 0 Hz and power 1 at 100 Hz. The documented power-weighted mean is 10 Hz, but the helper reports 100 Hz because it excludes the DC power from the denominator. Rendered signals with DC offset can therefore appear higher in frequency than their spectra indicate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accumulation starts at bin one
- confidence: sure

## The offline render ignores asynchronous booking callbacks
- where: packages/audio/src/testing/renderEngine.ts:71 (render)
- scenario: Pass an async play callback that awaits engine asset preparation before booking a sample, or an async later.run that waits before changing a voice. Both typecheck as void callbacks. The render can start or resume before the booking or change, and a rejected callback promise escapes the helper's error handling instead of rejecting the render request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callback return values are discarded at all three invocation sites
- confidence: sure

## Pause validation can accept a time at or beyond the rendered buffer's end
- where: packages/audio/src/testing/renderEngine.ts:42 (renderEngineStereo)
- scenario: Request 0.100009 seconds at 48 kHz with a pause at 0.100005 seconds. Validation accepts the pause, but the context has only 4800 frames, ending at 0.1 seconds. The pause is outside the actual render and the context rejects it after the helper has already invoked play. The helper should validate against the render length it actually constructs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pause validated against unrounded duration
- confidence: likely

## A partial clock advance can report a future worklet note as sounding
- where: packages/audio/src/testing/fakeProcessor.ts:36 (createFakeProcessor.render)
- scenario: Book a sustained note for 2 ms at 48 kHz and stall for 1 ms from time zero. The render executes frames 0 through 127, including the start at frame 96, and says the note is sounding at context time 1 ms. Another partial advance within that same block cannot consume newly posted events because the cursor is already at frame 128.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render rounds the target clock up to a full block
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

<!-- done: 15 findings, files read: 16 -->
