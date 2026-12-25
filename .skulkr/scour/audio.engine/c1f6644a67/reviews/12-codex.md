## RMS reads silence for low-level signals that are exactly on the positive side of zero
- where: packages/audio/src/analyser.ts:68 (level)
- scenario: A constant signal of +0.004 across the analysis window gives byte 128 for every sample, so level() returns 0 despite the nonzero RMS. The opposite polarity falls below byte 128 and reports a nonzero level for the same amplitude.
- evidence: read
- severity: medium
- fix: packages/audio/src/analyser.ts
- size: function
- cause: unsigned byte quantization before RMS
- confidence: sure

## Muting a bus during a fade to zero leaves it audible until the fade finishes
- where: packages/audio/src/buses.ts:119 (apply)
- scenario: Call setGain(0, 1000) on a sounding bus and mute(true) midway through. audible() reports false immediately, but the equal-target shortcut leaves the scheduled tail audible. Soloing another bus during that fade has the same result.
- evidence: read
- severity: medium
- fix: packages/audio/src/buses.ts
- size: function
- cause: target equality hides active automation when audibility changes
- confidence: sure

## Response coefficients shift high cutoffs that are still below Nyquist
- where: packages/audio/src/biquad.ts:65 (biquadCoefficients)
- scenario: A 44.1 kHz analyser or filter plot requests a notch at 22048 Hz. It is inside the valid 22050 Hz Nyquist boundary, but the coefficients place its null at 22045.59 Hz, disagreeing with the requested Web Audio filter.
- evidence: read
- severity: low
- fix: packages/audio/src/biquad.ts
- size: line
- cause: cutoff clamped inside the valid frequency range
- confidence: sure

## Changing the caller's bus array changes the default for graphs alone
- where: packages/audio/src/createAudioEngine.ts:329 (graph)
- scenario: Pass a mutable ['sfx', 'music'] as buses, then sort the array for a mixer UI. graph() now feeds music, while play() still defaults to sfx and busNames() still reports sfx first. Clearing the caller's array instead makes graph() throw for an unknown bus.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: graph default reads mutable configuration after construction
- confidence: sure

## One throwing insert cleanup skips all subsequent buses during disposal
- where: packages/audio/src/buses.ts:142 (dispose)
- scenario: Add a custom effect whose dispose throws on the first bus, and a delay effect on the second bus. Engine disposal still disconnects the master, but never disposes the second bus chain or breaks its delay feedback loop. A retained second bus handle still accepts inserts after engine disposal.
- evidence: read
- severity: medium
- fix: packages/audio/src/buses.ts
- size: function
- cause: bus teardown loop exits on the first caller exception
- confidence: sure

## Existing insert settlement promises can hang after disposal
- where: packages/audio/src/insertPump.ts:72 (stop)
- scenario: Request settled() during a running insert crossfade and dispose the bus graph before it finishes. If an effect's dispose hook throws, the chain cancels the fade through stop() and never reaches release(). Previously returned promises stay pending even though a fresh settled() resolves immediately.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPump.ts, packages/audio/src/inserts.ts
- size: function
- cause: stopped pump leaves waiters behind and depends on later fallible cleanup
- confidence: sure

## Reordering two inserts can bypass the effect the caller never moved
- where: packages/audio/src/insertPlan.ts:35 (nextStep)
- scenario: With live inserts [reverb, compressor], move reverb to index 1. Both singleton subsequences are equally long, so the planner keeps reverb and temporarily bypasses the compressor. The compressor drops out of the signal path during a move that the planner says will leave every other effect sounding.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPlan.ts, packages/audio/src/inserts.ts
- size: design
- cause: order-only tie breaking loses the edited slot's identity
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
