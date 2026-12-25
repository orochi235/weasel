## Muting a bus during a ramp to zero leaves the ramp audible
- where: packages/audio/src/buses.ts:119 (createBusGraph.apply)
- scenario: Call setGain(0, 2000) on a playing bus and then mute it halfway through. The fader's recorded target is already zero, so the mute skips the gain write and audio continues until the ramp ends.
- evidence: read
- severity: medium
- fix: packages/audio/src/buses.ts
- size: function
- cause: target equality used as current gain equality
- confidence: sure

## Biquad coefficients shift cutoffs within the supported frequency range
- where: packages/audio/src/biquad.ts:65 (biquadCoefficients)
- scenario: At a 48 kHz sample rate, request a notch at 23998 Hz. The coefficients center the notch at 23995.2 Hz, so evaluating them at the requested frequency misses the null that a node tuned to 23998 Hz produces.
- evidence: read
- severity: low
- fix: packages/audio/src/biquad.ts
- size: line
- cause: artificial clamp inside the Nyquist interval
- confidence: sure

## Editing the options array changes only the default graph bus
- where: packages/audio/src/createAudioEngine.ts:328 (createAudioEngine.graph)
- scenario: Create an engine with a mutable buses array containing 'sfx' and 'music', then reverse that array for a mixer display. A parameterless graph now feeds music while a parameterless play still feeds sfx and busNames still reports sfx first. All three should use the configured order.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: retained caller-owned array read after initialization
- confidence: sure

## A throwing insert dispose hook prevents teardown of subsequent buses
- where: packages/audio/src/buses.ts:142 (createBusGraph.dispose)
- scenario: Add custom effects to two buses of an engine using a shared AudioContext. If the first effect's dispose hook throws, the second chain never disposes. Its effects remain wired and its hooks never run. Calling engine.dispose again cannot complete the skipped teardown because the disposed flag is already set.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/wrapper.ts, packages/audio/src/inserts.ts
- size: function
- cause: teardown traversal aborts on the first caller exception
- confidence: sure

## A settled promise can hang after insert teardown
- where: packages/audio/src/insertPump.ts:72 (createInsertPump.stop)
- scenario: While an insert crossfade is running, obtain the chain's settled promise and dispose the engine. If an effect dispose hook throws, chain teardown has stopped the pump but exits before release. The preexisting promise never resolves even though a fresh settled call resolves immediately.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: stopping leaves waiters dependent on later fallible cleanup
- confidence: sure

## A single-slot move can temporarily bypass a different effect
- where: packages/audio/src/insertPlan.ts:35 (nextStep)
- scenario: With two settled inserts A and B, call A.moveTo(1). The rank sequence [1, 0] ties, so the planner keeps A and fades B out and back in. A compressor in B therefore drops out audibly during a move of A, despite the transition's intent to keep the other slots sounding.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: design
- cause: order diff loses the identity of the explicitly moved slot
- confidence: sure

## Delay feedback below unity can round to unity and repeat indefinitely
- where: packages/audio/src/effects.ts:134 (checkFeedback)
- scenario: A feedback slider approaches infinite sustain and sends 0.99999999. The preconversion guard accepts it, but the float32 AudioParam rounds it to 1. The feedback loop can retain a repeat at unity instead of decaying, while feedback() reports the accepted subunity value.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: line
- cause: stability check precedes float32 conversion
- confidence: sure

## Zero-release envelopes disagree at the gate timestamp
- where: packages/audio/src/envelope.ts:49 (envelopeLevel)
- scenario: Use a 100 ms gate with sustain 1 and release 0. The envelope points schedule a step to zero at 100 ms, while envelopeLevel returns 1 exactly there. A renderer sampling at that boundary receives the held level even though the release has already ended.
- evidence: read
- severity: low
- fix: packages/audio/src/envelope.ts
- size: line
- cause: inclusive held-phase check precedes zero-duration release check
- confidence: sure

## Closing a running context leaves ramp completion waiting on wall time
- where: packages/audio/src/audioTime.ts:62 (afterRamp)
- scenario: Start an insert edit with a five-second crossfade on a supplied running AudioContext, await the chain's settled promise, and close the context just after the edit begins. The close ends the audio immediately, but the transition and its cleanup wait almost five seconds because the statechange listener is only installed after a timer observes a stopped context.
- evidence: read
- severity: low
- fix: packages/audio/src/audioTime.ts
- size: function
- cause: close is only observed through a pending timer while running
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

<!-- done: 9 findings, files read: 11 -->
