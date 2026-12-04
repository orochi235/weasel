## A load in flight at dispose, or any load/decode/register after it, keeps its buffer after `dispose()` "frees every one"
- where: packages/audio/src/createAudioEngine.ts:280 (createAudioEngine: `load`, `loadAll`, `decode`, `register` passed straight through; `dispose` calls `sounds.clear()` once)
- scenario: engine on a consumer-owned `context` (left open by dispose); `engine.load('music.ogg')` is awaiting fetch/decode when `engine.dispose()` runs `sounds.clear()`. The task then resolves and `store()` (soundCache.ts:37) puts the decoded buffer into `buffers` and `byUrl`, after the clear, so the disposed engine holds a full decoded track for as long as anything references it. Likewise `engine.register(buf)` / `engine.decode(bytes)` after dispose store with nothing ever to free them. Should: refuse (or drop the result of) a load/decode/register once disposed, as `analyser` and `graph` already refuse.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/soundCache.ts
- size: function
- cause: no disposed guard on the sound-cache pass-throughs; clear() doesn't cover in-flight tasks
- confidence: sure

## A delay effect's `time` below one render quantum is silently raised to it
- where: packages/audio/src/effects.ts:160 (createDelayEffect, `delay.connect(loop); loop.connect(delay)`)
- scenario: `createDelayEffect(ctx, { time: 1 })` or `setTime(0)`: the `DelayNode` sits in a feedback cycle, and Web Audio clamps a cycled delay's `delayTime` to at least 128 frames (~2.9 ms at 44.1 kHz), so the repeats come at ~2.9 ms rather than the 0–2.9 ms the documented range `0..maxTime` and `checkTime` accept. Should: document/refuse a time below `128 / sampleRate`, or note the floor.
- evidence: read (spec behavior of DelayNode in a cycle)
- severity: low
- fix: packages/audio/src/effects.ts
- size: line
- cause: range check ignores the cycle's render-quantum floor
- confidence: likely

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

<!-- done: 2 findings, files read: 11 -->
