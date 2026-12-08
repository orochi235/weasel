## `stop()`, `cancelKey` and `stopAll` on a voice the lookahead started but has not sounded call `onDone`, where `release()` in the same window reports `onDrop('stopped')`
- where: packages/audio/src/voices.ts:156 (voiceHandle.stop), also :338 (stopAll), :345 (cancelKey)
- scenario: `playNote({ pitch: 'A4', when: engine.now() + 80 })`, then on the next tick (scheduler has already run `startVoice` because 80 ms < lookahead 100) call `handle.stop()`. `teardown` sees `voice.source !== null`, so no `reportDrop`; the source's `onended` is still set, so it fires and calls `onDone` for a voice that never made a sound. Calling `handle.release()` at the same moment instead nulls `onended` and reports `onDrop('stopped')` (the branch at :179, ruled in docs/unruled.md 2026-11-23 for exactly this reason: "the same call otherwise cancels or sounds depending on lookahead timing the caller cannot see"). `VoiceDropReason`'s doc says `stopped` covers "stopped, released or `cancelKey`ed before it came due", so stop/cancelKey/stopAll should report the drop too; whether the caller gets `onDone` or `onDrop` from `stop()` now depends on whether a scheduler pass has run. Same with `stop(fadeMs)` whose fade ends before `when`: the fade branch runs, the source is stopped before it starts, and `onDone` fires.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: not-yet-heard check lives only in release()
- confidence: sure

## A worklet voice's second `stop(fadeMs)` with a longer fade cuts the voice at a nonzero level; a node voice takes the later stop
- where: packages/audio/src/worklet/voiceMixer.ts:91 (receive, `stop` branch)
- scenario: worklet synth voice, `h.stop(50)` then 10 ms later `h.stop(500)`. voices.ts:165 posts a new level ramp to 0 over 500 ms and `source.stop(now + 0.5)`. The mixer keeps `Math.min(v.stop, …)`, so the voice is silenced at the first stop (≈40 ms later) while the level ramp is only ~8% of the way down → audible click. On a node voice the Web Audio spec applies the last `stop()` call, so the same calls fade out cleanly over 500 ms. `synthVoices` doc promises the handle behaves as a node voice's does. (The min is right for teardown's `stop()` at 0, since that is never later than a pending stop; it is wrong for a replaced fade.)
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/protocol.ts
- size: line
- cause: stop events combined by min instead of last-wins
- confidence: likely

## A worklet voice that already played out during a main-thread stall still takes a pool slot when the scheduler catches up, stealing a live voice
- where: packages/audio/src/voices.ts:120 (startVoice, slot acquisition)
- scenario: `synthVoices: 'worklet'`, bus at its voice limit, `playNote({ pitch, duration: 20, when: now + 50 })`, then the main thread stalls 300 ms (the case worklet mode exists for). The processor plays the note and posts `ended`; `workletSource.end()` marks it ended. When the scheduler pass finally runs `startVoice`, it acquires a slot and tears down the oldest/quietest live voice (`acquired.stolen`), then sets `onended`, which immediately queues teardown of the new voice. A voice that is already over evicts one that is still sounding. startVoice should skip the acquire (and the steal) for a booked source that has already ended.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: slot taken without checking booked source ended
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
