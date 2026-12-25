## Muting a bus during a fade to zero leaves it audible until the fade ends
- where: packages/audio/src/buses.ts:119 (apply)
- scenario: Set a playing bus to zero over two seconds and immediately mute it or solo another bus. The effective target is already zero so apply skips the write even though the fader is still above zero. The bus reports inaudible while its signal keeps fading.
- evidence: read
- severity: medium
- size: function
- cause: target equality ignores a change in audibility during automation
- confidence: sure

## The default graph bus changes when the caller edits the options array
- where: packages/audio/src/createAudioEngine.ts:329 (graph)
- scenario: Construct an engine with buses ['sfx', 'music'], then sort the original array. Default play still uses sfx, while a default graph now feeds music. Replacing the first array item with an unconfigured name makes default graph creation throw.
- evidence: read
- severity: medium
- size: line
- cause: graph reads mutable input after voices capture the default
- confidence: sure

## Constructing an engine on a closed context starts a scheduler with no possible audio output
- where: packages/audio/src/createAudioEngine.ts:251 (createAudioEngine)
- scenario: Close a caller-owned context and pass it to createAudioEngine during a remount. The engine accepts the context and arms its recurring scheduler, even though the closed context cannot unlock and its clock cannot carry scheduled playback.
- evidence: read
- severity: medium
- size: line
- cause: context state is unchecked before starting resources
- confidence: sure

## Reverb rejects decoded impulses recorded at a different sample rate
- where: packages/audio/src/effects.ts:103 (createReverbEffect)
- scenario: Pass a 44.1 kHz AudioBuffer decoded on another context to a 48 kHz engine as the documented impulse buffer. Assigning the buffer to the convolver throws instead of yielding a usable reverb. The public option describes loaded or synthesized buffers without the same-rate requirement.
- evidence: read
- severity: medium
- size: design
- cause: reverb passes arbitrary impulse buffers to a sample-rate-constrained node
- confidence: likely

## Zero-length releases disagree at the gate
- where: packages/audio/src/envelope.ts:49 (envelopeLevel)
- scenario: Use attack 0, sustain 1, release 0 and a gate of 100 ms. At 100 ms envelopeLevel returns 1, while envelopePoints ends there with a step to zero. The sampled envelope holds through the gate sample despite the instantaneous release.
- evidence: read
- severity: low
- size: line
- cause: inclusive held interval shadows the zero-duration release
- confidence: sure

## An adjacent move can remove the neighboring effect instead of the moved effect
- where: packages/audio/src/insertPlan.ts:35 (nextStep)
- scenario: With live inserts [delay, filter], call delay.moveTo(1). The index sequence is [1, 0] and the tie rule keeps delay, so the filter is crossfaded out and reinserted before delay. The edit can audibly drop the filter for a transition even though the planner promises only the moved slot goes out.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPlan.ts, packages/audio/src/inserts.ts
- size: design
- cause: longest-subsequence ties discard the identity of the moved slot
- confidence: sure

## Pending settled promises can hang if an effect throws during graph disposal
- where: packages/audio/src/insertPump.ts:72 (stop)
- scenario: Start removing an effect with a positive fade, save the result of inserts.settled(), and dispose the engine before the fade ends. If the effect's disposal hook throws, the owning chain never reaches release(). Stop already canceled the callback, so the saved promise hangs even though later settled() calls resolve.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPump.ts, packages/audio/src/inserts.ts
- size: function
- cause: stopping cancels the ramp but leaves waiters dependent on later teardown
- confidence: sure

## A canceled audio-clock wait leaves a custom timer armed when its handle is null
- where: packages/audio/src/audioTime.ts:42 (atAudioTime)
- scenario: Supply a one-shot timer pair backed by a host with one timer slot, using null as the handle for that slot. Dispose a bus graph during an insert fade. The cancel closure skips clearTimer for this valid opaque handle, leaving the host timer armed until it fires.
- evidence: read
- severity: low
- size: function
- cause: null represents both no timer and a valid custom timer handle
- confidence: sure

## The coefficient helper shifts valid cutoffs just below Nyquist
- where: packages/audio/src/biquad.ts:65 (biquadCoefficients)
- scenario: Ask for a highpass at 22049 Hz with a 44100 Hz sample rate. The helper computes the response for 22045.59 Hz, shifting the cutoff across most of the remaining band even though the same node setting is inside the valid frequency range.
- evidence: read
- severity: low
- size: line
- cause: interior frequency clamp is wider than the node's boundary
- confidence: sure

## Quiet signals give the level meter a nonzero quantization floor
- where: packages/audio/src/analyser.ts:66 (level)
- scenario: Meter a sine with peak amplitude 0.001, a normal signal during a fade-out. Negative samples quantize to byte 127 while positive samples quantize to 128, giving roughly 0.0055 RMS instead of 0.0007. The meter stays near the same level as the signal fades further.
- evidence: read
- severity: medium
- size: function
- cause: RMS is computed from floor-quantized bytes instead of float samples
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
