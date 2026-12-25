## Muting a bus can leave its fade audible
- where: packages/audio/src/buses.ts:119 (apply)
- scenario: Call setGain(0, 1000) on a playing bus, then mute it halfway through. The stored target already equals zero, so mute skips the write and the bus remains audible until the original fade ends. Soloing another bus has the same problem.
- evidence: read
- severity: medium
- size: function
- cause: target equality ignores in-flight automation
- confidence: sure

## One throwing insert disposal can strand other buses and pending edits
- where: packages/audio/src/buses.ts:142 (dispose)
- scenario: Put a custom effect whose cleanup throws on the first bus and start an insert fade on the second bus of an engine with a supplied context. Engine disposal stops the tick timer, then the first bus throws. The second chain never cancels its fade, clears its slots or resolves an existing settled promise. On the first bus a throw can also skip later effect cleanup and release of waiters. Engine disposal is already marked complete, so calling it again cannot finish the cleanup.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: teardown loops abort on caller exceptions
- confidence: sure

## An invalid fade option leaves a connected master behind
- where: packages/audio/src/buses.ts:85 (createBusGraph)
- scenario: Call the exported createBusGraph with a negative fadeMs from a duration control. It connects the master to the supplied context's destination and a fader to that master before createInsertChain rejects the option. The caller receives no graph to disconnect, and retrying repeats the partial construction.
- evidence: read
- severity: low
- size: line
- cause: fade validation occurs after wiring
- confidence: sure

## Editing the original bus list changes only the default for patch graphs
- where: packages/audio/src/createAudioEngine.ts:329 (graph)
- scenario: Construct the engine with ['sfx', 'music'], then reorder that same settings array to put music first. graph() now feeds music while play() still defaults to sfx and busNames() still reports sfx first. Removing the first configured name and adding a new one at the front can also make graph() throw.
- evidence: read
- severity: medium
- size: line
- cause: default bus read from a mutable caller array
- confidence: sure

## A disposed analyser stays connected to outputs wired through its public node
- where: packages/audio/src/analyser.ts:103 (dispose)
- scenario: Use the public node for advanced wiring by connecting it to a recorder. Disposing the tap removes the input edge, but the disposed analyser remains attached to the recorder, including when engine.dispose() runs on a supplied context. The tap's owned node should detach from the graph on disposal.
- evidence: read
- severity: low
- size: line
- cause: disposal assumes the exposed node has no outputs
- confidence: sure

## Zero-length release disagrees with the envelope breakpoints at the gate
- where: packages/audio/src/envelope.ts:49 (envelopeLevel)
- scenario: With attack 5, sustain 1, release 0 and a gate at 100 ms, envelopePoints ends at zero at 100 ms, while envelopeLevel at 100 ms returns 1. A zero-release cutoff envelope can therefore hold one extra sample in the kernel even when the gain envelope keeps the voice sounding through that sample.
- evidence: read
- severity: low
- size: line
- cause: gate equality is treated as still held
- confidence: sure

## A narrow bandpass near Nyquist is evaluated at the wrong cutoff
- where: packages/audio/src/biquad.ts:65 (biquadCoefficients)
- scenario: At a 48 kHz sample rate, a bandpass configured at 23999 Hz with Q 10 gets coefficients for 23995.2 Hz. Its center moves several bandwidths, so the numerical response and worklet filter can strongly attenuate the requested center where the Web Audio node peaks.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: cutoff clamped inside the legal frequency range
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

<!-- done: 7 findings, files read: 11 -->
