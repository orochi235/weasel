## Moving an insert later in the chain pulls every slot it passes out of the signal path instead of the moved one
- where: packages/audio/src/insertPlan.ts:15 (nextStep)
- scenario: a bus chain live as [A, B, C]; `slotA.moveTo(2)` makes `order` [B, C, A]. `nextStep` compares `live[i]` with `wanted[i]` and takes out `wanted[i]`: step 1 out B (live[0]=A≠B), step 2 out C (live [A, C] vs wanted [C, A]), step 3 in B at 0, step 4 in C at 1. Four crossfades, during which B and C (say a compressor and a reverb) drop out of the signal while A stays in. The edit should be out A, in A at the end: two crossfades, and the untouched slots never stop sounding. Taking out `live[i]` instead fixes this case but breaks moving one slot earlier the same way (C to the front takes out A and B), so a correct rule keeps the longest run of `live` already in `order`'s relative order and takes out only the rest.
- evidence: read (traced by hand through `moveTo` in packages/audio/src/inserts.ts:115 and `nextStep`)
- severity: medium
- fix: packages/audio/src/insertPlan.ts
- size: function
- cause: greedy out-choice rather than longest-common-subsequence keep set
- confidence: sure

## A delay time below one render quantum is accepted but runs at 128 frames
- where: packages/audio/src/effects.ts:148 (checkTime / createDelayEffect)
- scenario: `createDelayEffect(ctx, { time: 0 })` or `setTime(1)` passes `checkTime` (0..maxTime). The `DelayNode` always sits in the `loop` feedback cycle (`delay → loop → delay`, wired even at feedback 0), and the Web Audio spec clamps a delay in a cycle to a minimum of one render quantum, so at 48 kHz the repeats come every ~2.67 ms, not the 0 or 1 ms asked for, and `setTime` sweeps below that floor do nothing. Either the floor is documented and checked, or the line moves out of the cycle when no feedback is wanted.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: line
- cause: unchecked spec clamp for a DelayNode in a cycle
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
