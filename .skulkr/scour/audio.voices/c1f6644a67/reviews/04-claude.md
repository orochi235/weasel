# Findings: audio_4

## `stop()`, `cancelKey` and `stopAll` on a voice the lookahead has started but not yet sounded report `onDone`, not `onDrop('stopped')`
- where: packages/audio/src/voices.ts:186 (voiceHandle.stop), also :330 (stopAll) and :336 (cancelKey)
- scenario: `engine.play(id, { when: engine.now() + 80, onDone, onDrop })` with the default 100 ms lookahead; the scheduler fires `begin` at once, so `voice.source` exists. The caller then calls `handle.stop()` (or `engine.cancelKey(key)`) 30 ms later, before `when`. `teardownVoice` sees a source, skips `reportDrop`, and stops it; the source's `onended` runs `teardown` + `onDone()`. So the voice never sounded but the owner hears `onDone`. Called 40 ms earlier — before the scheduler's pass — the same `stop()` finds `source === null` and reports `onDrop('stopped')`. `VoiceDropReason` documents `stopped` as "stopped, released or `cancelKey`ed before it came due", and `PlayOptions.onDone` as "stopped … after it started". `release()` already handles this window (`ctx.currentTime * 1000 < voice.when` → null `onended`, teardown, `reportDrop('stopped')`), which docs/unruled.md (2026-11-23) ruled is the right answer because otherwise "the same call cancels or sounds depending on lookahead timing the caller cannot see". `stop`, `cancelKey` and `stopAll` still give the timing-dependent answer. A `stop(fadeMs)` in this window takes the fade path and also ends in `onDone`.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: the not-yet-heard check lives only in `release()`, not in teardown or the other stop paths
- confidence: sure

## A voice whose starter throws has already evicted an audible voice from a full pool
- where: packages/audio/src/voices.ts:138 (startVoice)
- scenario: a bus is at its voice limit, and a voice comes due whose `starter.start` throws (the `failed` drop reason). `startVoice` acquires a slot, tears down the stolen victim, and only then calls `starter.start`; the throw drops the new voice with `failed`. The victim was cut for a voice that never played, and the freed slot is released empty. The steal should happen only once the new source exists, or the victim should be torn down after `start` succeeds.
- evidence: read
- severity: low
- size: function
- cause: steal taken before the start that can fail
- confidence: sure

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

<!-- done: 2 findings, files read: 12 -->
