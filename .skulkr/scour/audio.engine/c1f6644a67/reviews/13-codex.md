## Mutating the options array changes the default graph bus after engine creation
- where: packages/audio/src/createAudioEngine.ts:329 (createAudioEngine)
- scenario: Create an engine with a mutable buses array containing sfx and music, then reverse the array to arrange a UI list. graph() now routes to music while play() still defaults to sfx. If the array's first entry is replaced with a new name, graph() throws.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: borrowed array read after initialization
- confidence: sure

## Muting a bus during its fade to zero leaves the fade audible
- where: packages/audio/src/buses.ts:119 (apply)
- scenario: Call setGain(0, 2000) on a sounding bus, then mute(true) halfway through. The bus reports inaudible while the fader continues the old ramp for another second. A solo on another bus during the same fade has the same effect.
- evidence: read
- severity: medium
- fix: packages/audio/src/buses.ts
- size: function
- cause: target equality hides audibility transitions
- confidence: sure

## A throwing insert disposal prevents cleanup of other buses
- where: packages/audio/src/buses.ts:142 (dispose)
- scenario: Put a custom insert with a throwing dispose hook on sfx and regular inserts on music. Engine disposal disconnects the master through its outer cleanup loop, but skips disposal of the music chain. Its effects remain wired and its retained insert handle still accepts edits.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: teardown loops exit on the first hook failure
- confidence: sure

## Scheduled callbacks can fire after disposal or cancellation in the same lookahead pass
- where: packages/audio/src/createAudioEngine.ts:303 (schedule)
- scenario: Schedule two callbacks due in the same lookahead window. Have the first dispose the engine or call cancelKey for the second callback's key. The second callback still runs because the scheduler moved both callbacks into its local due batch before calling the first.
- evidence: read
- severity: medium
- fix: packages/audio/src/scheduler.ts
- size: function
- cause: cancellation only reaches the pending queue
- confidence: sure

## A throwing graph disposal hook leaves the disposed graph tracked by the engine
- where: packages/audio/src/createAudioEngine.ts:188 (patchGraphs)
- scenario: Create a graph, add a custom node whose dispose hook throws, and dispose the graph while it is stopped. Graph teardown runs synchronously and propagates the hook error. The engine never installs the settled handler that removes the graph from its live set, so repeated failed disposals accumulate until engine disposal.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: tracking cleanup registered only on successful return
- confidence: sure

## An adjacent move can crossfade out the effect the caller left in place
- where: packages/audio/src/insertPlan.ts:36 (nextStep)
- scenario: With a settled chain [A, B], call A.moveTo(1). The mapped live positions are [1, 0], and the earliest-ending subsequence keeps A. The pump therefore crossfades B out and back in. A delay or reverb in B becomes temporarily inaudible even though the documented move behavior says A drops out.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: design
- cause: order-only planning loses the identity of the moved slot
- confidence: sure

## Disposing a delay disconnects consumer wiring on the exposed node
- where: packages/audio/src/effects.ts:178 (createDelayEffect)
- scenario: Connect the exposed delay node to an analyser to monitor the echoes, then remove the effect from its insert slot. The promised feedback-loop cleanup also cuts the analyser connection because it disconnects every outgoing edge on the public node.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: line
- cause: untargeted delay disconnect
- confidence: sure

## The analyser reports a biased RMS level for quiet signals
- where: packages/audio/src/analyser.ts:68 (level)
- scenario: Analyse a quiet sine of peak amplitude 0.005, for example while measuring the end of a fade. Byte conversion floors the positive half-cycles to 128 and the negative half-cycles to 127, producing an RMS around 0.0055 rather than the signal's 0.0035.
- evidence: read
- severity: low
- fix: packages/audio/src/analyser.ts
- size: function
- cause: RMS computed from asymmetric byte quantization
- confidence: sure

## Zero-Q notch coefficients leave signal that the native filter removes
- where: packages/audio/src/biquad.ts:69 (biquadCoefficients)
- scenario: Use a notch at 1000 Hz with Q set to zero, for example when turning a notch's width all the way up in a filter editor. The native zero-Q interior notch is silent, while the numerical filter substitutes Q = 0.0001 and still passes DC and frequencies near Nyquist. This differs between native and numerical synthesis.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: positive Q floor replaces the zero-Q limit
- confidence: likely

## A zero-release envelope returns a nonzero level at its end time
- where: packages/audio/src/envelope.ts:49 (envelopeLevel)
- scenario: Resolve an envelope with sustain 1 and release 0, then sample envelopeLevel at t = gate = 100 ms. It returns 1 while the final envelopePoints breakpoint and the voice kernel both end at zero at that time.
- evidence: read
- severity: low
- fix: packages/audio/src/envelope.ts
- size: line
- cause: inclusive held interval takes precedence over a zero-length release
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

<!-- done: 10 findings, files read: 11 -->
