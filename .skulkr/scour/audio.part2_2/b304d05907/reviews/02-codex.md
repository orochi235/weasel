## Quietest steals keep the old victim after voice gains change
- where: packages/audio/src/voices.ts:321 (poolGain)
- scenario: With a limit of two, play held voices A at gain 0.2 and B at 0.8. Schedule C inside the lookahead and let the scheduler seat it, so it schedules A's cut. Before C starts, raise A to 1 with setGain. The pool record changes, but the interval planner never runs and still cuts A. If C were seated after the gain change, the planner would cut B.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: rank changes do not invalidate planned cuts
- confidence: sure

## A loud voice can fade past a scheduled start while the quieter held voice is stolen
- where: packages/audio/src/voiceSlots.ts:127 (holding)
- scenario: With a quietest limit of two, a future C is seated and scheduled to steal quiet A. Start a fade on louder B that ends after C begins. If B already has a natural end before the fade ends, its effective end is unchanged, so holding skips replanning. B now ranks zero as a fading voice, but C still steals A.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: end-time comparison misses a change in fade priority
- confidence: sure

## A worklet voice stopped before its first render loses its drop callback
- where: packages/audio/src/voices.ts:150 (startVoice)
- scenario: In worklet mode, call playNote with onDrop and immediately stop the returned handle in the same task. If the processor receives both messages before rendering the note, it reports ended with unheard. The immediate main-thread teardown already cleared voice.source, so the later onended handler calls teardown with no source and neither teardown nor onDone reports anything. The caller should receive onDrop('stopped').
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: drop reporting depends on a source cleared before the processor confirms audibility
- confidence: sure

## Synth calls accept a loop option through shared playback settings and ignore it
- where: packages/audio/src/types.ts:140 (NoteOptions), packages/audio/src/types.ts:158 (NoiseOptions)
- scenario: Spread a PlayOptions preset containing loop: true into either playNote({ ...preset, pitch: 'A4', duration: 250 }) or playNoise({ ...preset, noise: 'pink', duration: 250 }). Both typecheck, but both voices release after 250 ms. The API should reject a loop field on these calls as it rejects when on StreamOptions.
- evidence: read
- severity: low
- fix: packages/audio/src/types.ts
- size: design
- cause: structural assignability through Omit admits unsupported fields
- confidence: sure

## A note partial stops advancing in phase while its pitch is above Nyquist
- where: packages/audio/src/voiceKernel.ts:171 (createNoteKernel)
- scenario: At a 48 kHz sample rate, bend a held 5 kHz inharmonic note with a 4x partial up by a third and back with setDetune, or the kernel's retune. The partial moves above 24 kHz and returns. It resumes from the phase just before the upward bend, as though no samples had elapsed while it was inaudible. Retuning should advance the oscillator's phase even while the partial is suppressed.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: Nyquist guard skips the phase update
- confidence: sure

## Moving a spatialized voice during a gain ramp leaves the old distance gain in effect
- where: packages/audio/src/voices.ts:326 (place)
- scenario: Start a held voice at the listener and call setGain(0.5, 2000) from gain 1. Halfway through the ramp, move the listener so distance attenuation drops to one half. The voice keeps its previous output level of 0.75 at the move and ramps to 0.25 over the remaining second. The current base level of 0.75 should immediately be multiplied by the new attenuation, producing 0.375 at the move, with the remaining base ramp continuing at that attenuation.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: spatial edits anchor the new ramp at a level scaled by the old distance
- confidence: sure

## Files read

packages/audio/src/types.ts
packages/audio/src/voiceChains.ts
packages/audio/src/voiceDrops.ts
packages/audio/src/voiceKernel.ts
packages/audio/src/voicePool.ts
packages/audio/src/voiceSlots.ts
packages/audio/src/voices.ts
packages/audio/src/worklet/loadVoiceProcessor.ts
packages/audio/src/worklet/protocol.ts
packages/audio/src/worklet/voiceGuard.ts
packages/audio/src/worklet/voiceMixer.ts
packages/audio/src/worklet/voiceProcessor.gen.ts
packages/audio/src/worklet/voiceProcessor.ts
packages/audio/src/worklet/workletVoices.ts

<!-- done: 6 findings, files read: 14 -->
