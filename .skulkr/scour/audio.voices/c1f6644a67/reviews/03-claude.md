# audio_4 findings

## stop() and cancelKey() of a voice the scheduler started inside the lookahead report onDone; release() of the same voice reports onDrop('stopped')
- where: packages/audio/src/voices.ts:186 (voiceHandle.stop), packages/audio/src/voices.ts:347 (cancelKey)
- scenario: `play(snd, { when: now + 80, onDone, onDrop })`. A scheduler pass fires it 80 ms early (lookahead 100), so it has a source but has not sounded. `handle.release()` takes the branch at voices.ts:196: it nulls `onended`, tears down and reports `onDrop('stopped')` (tested in createAudioEngine.synth.test.ts:134 and worklet.test.ts:267). `handle.stop()` or `engine.cancelKey(key)` on the same voice instead goes straight to `teardown`, which stops the source, and `onended` then calls `onDone`. `stop(fadeMs)` books a fade on a voice that has not sounded and also ends in `onDone`. types.ts documents `stopped` as "stopped, released or `cancelKey`ed before it came due" and `onDone` as ending "after it started", so one voice gets two different answers depending on which method ended it. The `stopAll` case is ruled the other way by test (worklet.test.ts:222), so the question is release() against stop() and cancelKey().
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: the "not yet heard" check exists only in release()
- confidence: likely

## Stopping or cancelling a booked worklet voice that is due starts it first, which can steal an unrelated audible voice
- where: packages/audio/src/voices.ts:183 (voiceHandle.stop), packages/audio/src/voices.ts:340 (stopAll), packages/audio/src/voices.ts:347 (cancelKey)
- scenario: with `synthVoices: 'worklet'`, the main thread stalls past a booked note's `when` while its bus pool is full. Calling `handle.stop()` or `engine.cancelKey(key)` runs `catchUp` → `startVoice`, which calls `pool.acquire` and tears down the steal victim (possibly a music voice outside the key). Only then is the voice being cancelled torn down. Stopping a voice should free a slot, not evict another voice.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts
- size: function
- cause: catchUp is used as "settle state" but it also acquires a slot
- confidence: likely

## The 'quietest' steal policy treats a fading or releasing voice as being at full level
- where: packages/audio/src/voices.ts:186 (voiceHandle.stop fade branch), packages/audio/src/voices.ts:211 (setGain while fading)
- scenario: with `steal: 'quietest'`, a bed playing at gain 1 gets `stop(2000)` to fade out, and a full pool then takes a new voice. The pool still records that voice's gain as `baseGain × spatialGain` (1), because the fade and `release()` never call `pool.setGain`, and `setGain` during a fade writes `baseGain`. The pool therefore evicts a quiet voice that is still sounding (e.g. gain 0.3) instead of the one already ramping to silence.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts
- size: line
- cause: pool gain not updated on fade/release
- confidence: likely

## Files read
packages/audio/src/types.ts
packages/audio/src/voiceChains.ts
packages/audio/src/voiceDrops.ts
packages/audio/src/voiceKernel.ts
packages/audio/src/voicePool.ts
packages/audio/src/voices.ts
packages/audio/src/worklet/loadVoiceProcessor.ts
packages/audio/src/worklet/protocol.ts
packages/audio/src/worklet/voiceMixer.ts
packages/audio/src/worklet/voiceProcessor.gen.ts
packages/audio/src/worklet/voiceProcessor.ts
packages/audio/src/worklet/workletVoices.ts

<!-- done: 3 findings, files read: 12 -->
