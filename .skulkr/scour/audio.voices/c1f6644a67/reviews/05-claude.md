## `stop()`, `cancelKey`, `stopAll` and a steal before a voice's `when` call `onDone`, not `onDrop('stopped')`, once the lookahead has started it
- where: packages/audio/src/voices.ts:162 (voiceHandle.stop), packages/audio/src/voices.ts:340 (stopAll / cancelKey), packages/audio/src/voices.ts:58 (teardownVoice)
- scenario: `const h = engine.play(snd, { when: engine.now() + 80, onDone, onDrop })`, then `h.stop()` 10 ms later. The scheduler's lookahead (100 ms) has already run `startVoice`, so `voice.source` is set and `teardownVoice` takes the "has a source" branch: it stops the source, reports no drop, and the source's `onended` calls `onDone`. The voice never sounded. Called a few ms earlier, before the pass, the same `stop()` reports `onDrop('stopped')`. `VoiceDropReason`'s doc says `stopped` covers "stopped, released or `cancelKey`ed before it came due", and the 2026-11-23 ruling in `docs/unruled.md` (round 80) settled this exact window for `release()` alone, because otherwise "the same call cancels or sounds depending on lookahead timing the caller cannot see". `stop()` (with or without `fadeMs`, which can schedule the stop before `when`), `engine.cancelKey`, `engine.stopAll` and `dispose` (which should report `'disposed'`) still give the timing-dependent answer. A steal victim started early but not due also gets `onDone`.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: not-yet-due check lives only in `release()`, not in teardown
- confidence: sure

## A node voice holds a connected gain/panner chain from `play()` until it starts, outside the voice limit
- where: packages/audio/src/voices.ts:318 (createVoices.launch)
- scenario: `engine.play(snd, { when: engine.now() + 10_000 })` repeated for 500 events booked ahead. Each takes a chain at the call (`chains.take(deps.busInput(busName), …)`), connected to the bus, and keeps it for the whole wait. `voiceChains.ts` keeps idle chains off the bus because a chain wired to the destination "costs the audio thread every render quantum". The voice pool deliberately takes no slot until start for the same reason (`startVoice`'s comment), but the chain bypasses that, so 500 booked voices run 1000 live nodes and none of them counts toward `voiceLimit`.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts, packages/audio/src/voiceChains.ts
- size: design
- cause: chain taken at booking, not at start
- confidence: likely

## A worklet voice the processor has already ended still takes a slot, and may steal a sounding voice, when its scheduler pass runs late
- where: packages/audio/src/voices.ts:123 (startVoice), packages/audio/src/worklet/workletVoices.ts:84 (ensureBus onmessage)
- scenario: `synthVoices: 'worklet'`, a full bus pool, `playNote({ pitch, duration: 40, when: now + 50 })`, then a main-thread stall of a few hundred ms (the case the worklet mode exists for). The processor plays the note and posts `ended`, and `source.end()` marks the source ended with no `onended` yet. When the delayed pass finally runs `begin`, `startVoice` does not check this: it acquires a slot, tears down the pool's victim (cutting a sounding voice), and only then gets torn down itself through the queued `onended`. A voice that is already over should not evict one that is playing.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/workletVoices.ts, packages/audio/src/liveVoice.ts
- size: function
- cause: start path ignores a source that has already ended
- confidence: likely

## A steal happens before `starter.start`, so a start that throws cuts the victim for nothing
- where: packages/audio/src/voices.ts:126 (startVoice)
- scenario: full pool, and a node starter throws (`VoiceDropReason 'failed'`). `acquire` has already evicted the victim and `teardown(victim)` has stopped it. Then `start` throws, and the new voice is torn down as `'failed'`. The bus loses a sounding voice and gains nothing.
- evidence: read
- severity: low
- size: function
- cause: steal teardown ordered before fallible start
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

<!-- done: 4 findings, files read: 12 -->
