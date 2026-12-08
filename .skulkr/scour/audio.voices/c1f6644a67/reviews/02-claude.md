## stop(), cancelKey and stopAll before a voice's `when` report onDone, not onDrop, once the lookahead has started it
- where: packages/audio/src/voices.ts:212 (voiceHandle.stop), packages/audio/src/voices.ts:338 (stopAll), packages/audio/src/voices.ts:344 (cancelKey)
- scenario: `play(id, { when: engine.now() + 60, onDone, onDrop })`, then `handle.stop()` 20 ms later. The scheduler's lookahead (default 100 ms) has already run `startVoice`, so `voice.source` is set and `teardown` stops it; its `onended` calls `onDone`, though the voice was never heard. Called a few ms earlier, before the scheduler pass, the same `stop()` gives `onDrop('stopped')`. `VoiceDropReason`'s doc says `stopped` covers a voice "stopped, released or `cancelKey`ed before it came due", and `release()` already checks `ctx.currentTime * 1000 < voice.when` for exactly this window (ruled 2026-11-23 in docs/unruled.md, "the same call otherwise cancels or sounds depending on lookahead timing the caller cannot see"). `stop()`, `stop(fadeMs)` (whose fade can end before `when`), `cancelKey` and `stopAll` do not, so the same question is answered two ways. A sequencer booking notes slightly ahead and canceling them hits this on every cancel inside the lookahead.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: "not yet heard" check lives only in release()
- confidence: sure

## A worklet voice's second, longer stop(fadeMs) is cut at the first fade's end
- where: packages/audio/src/worklet/voiceMixer.ts:92 (receive, `stop` branch)
- scenario: on `synthVoices: 'worklet'`, `h.stop(50)` then `h.stop(500)` 10 ms later. `voiceHandle.stop` reschedules the level ramp to end 500 ms out and posts a second `stop` at now+500 ms, but the mixer keeps `Math.min(v.stop, …)`, so the voice is silenced at the first 50 ms mark with its level still near the top of the new ramp: a click. A node voice takes the later `stop()` (the last call to `AudioScheduledSourceNode.stop` wins) and fades over 500 ms. `synthVoices`' doc promises that a worklet voice's handle behaves as a node voice's does.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/workletSource (workletVoices.ts)
- size: function
- cause: stop event merged with min instead of replaced
- confidence: likely

## A starter that throws has already evicted a stolen voice
- where: packages/audio/src/voices.ts:142 (startVoice)
- scenario: a bus at its voice limit, then a play whose `starter.start` throws (reported as `onDrop('failed')`). `acquire` has already stolen the slot and `teardown(victim)` has stopped an audible voice before `starter.start` runs. The new voice then fails and releases its slot, so the bus loses a sounding voice and plays nothing in its place.
- evidence: read
- severity: low
- size: function
- cause: victim torn down before start succeeds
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

<!-- done: 3 findings, files read: 12 -->
