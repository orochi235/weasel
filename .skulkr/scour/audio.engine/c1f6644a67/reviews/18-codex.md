## Public scheduler callbacks can fire while the audio context is suspended
- where: packages/audio/src/createAudioEngine.ts:323 (schedule)
- scenario: Suspend the context, then schedule a callback for engine.now() + 50 with the default 100 ms lookahead. The running scheduler flushes it while the clock is frozen. A callback that hands its time to play() can lose the sound to the locked-context drop. The callback should wait for the running clock, as the schedule contract describes.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/scheduler.ts
- size: function
- cause: lookahead passes ignore the audio context state
- confidence: sure

## Closing a caller-owned context leaves a scheduler queue that can never drain
- where: packages/audio/src/createAudioEngine.ts:283 (createAudioEngine)
- scenario: Close a supplied context with a future callback pending, while retaining the engine in the host. The close hook stops the scheduler, whose stop preserves pending callbacks. Subsequent calls to schedule also append callbacks while the engine remains undisposed. All of those closures remain reachable until engine disposal despite the clock having permanently stopped.
- evidence: read
- severity: medium
- size: function
- cause: a permanent close uses the scheduler's restartable stop and scheduling still accepts entries
- confidence: sure

## Retuning a future nonlooping buffer erases its predictable end from voice allocation
- where: packages/audio/src/createAudioEngine.ts:115 (bufferStarter)
- scenario: With voiceLimit 1, play a short buffer for a future time and let the lookahead create its node. Call setRate(2) before that start, then book a second voice just after the first buffer's new end. The first voice now claims its slot indefinitely until its ended event, so a lookahead plan can count it against or provisionally cut it for the later voice. A pre-start retune has a predictable duration at the new rate and should keep a finite end.
- evidence: read
- severity: low
- size: function
- cause: one retune path covers both pre-start and mid-playback changes
- confidence: likely

## A bypass ramp that was replaced while suspended can keep insert settlement waiting
- where: packages/audio/src/insertPump.ts:104 (createInsertPump)
- scenario: Bypass a settled insert with the context running and suspend before its fade ends. Toggle the bypass back while suspended. The chain writes the new setting immediately and cancels the original gain automation, but settled() still waits for the old heldUntil. It can hang until resume even though every structural step and the replacement bypass write are complete.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPump.ts, packages/audio/src/inserts.ts
- size: design
- cause: bypass ramp deadlines can only be extended and have no owner
- confidence: sure

## Some band counts omit the highest FFT bin
- where: packages/audio/src/analyser.ts:96 (bands)
- scenario: Ask a default 2048-point analyser for 49 bands. The last upper edge floors 49 × (1024 / 49) to 1023, so bin 1023 contributes to no band. The last band's exclusive upper edge should be 1024 so the result includes the complete spectrum.
- evidence: read
- severity: low
- size: line
- cause: rounded fractional band width
- confidence: sure

## A custom scheduling timer can be left armed after engine disposal
- where: packages/audio/src/createAudioEngine.ts:222 (engineClock)
- scenario: Supply only setTimer, wrapping setTimeout and returning an opaque object containing the native handle, as the declared unknown return type and half-injection option permit. On dispose the engine passes the object to the default clearTimeout, so the scheduled pass still holds its callback until the timer expires. A matching cancel must be available for every accepted timer implementation.
- evidence: read
- severity: low
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/types.ts
- size: design
- cause: independently selected timer halves can disagree about handles
- confidence: sure

## The stream overloads lose URL options when a caller forwards a union source
- where: packages/audio/src/createAudioEngine.ts:69 (AudioEngine.stream)
- scenario: A wrapper accepts a source of type HTMLMediaElement | string and forwards an options variable typed StreamOptions | StreamUrlOptions, containing crossOrigin only when the source is a URL. The call fails overload resolution even though both runtime forms are supported. The public type needs an entry point that can carry the correlation between the two arguments, such as a union of argument tuples.
- evidence: read
- severity: low
- size: design
- cause: union overload narrows only the options argument
- confidence: sure

## Resampling a short reverb impulse can reduce its convolution level
- where: packages/audio/src/effects.ts:107 (createReverbEffect)
- scenario: Use a one-sample mono unit impulse from a 24 kHz buffer with normalize false and mix 1 in a 48 kHz context. The resampler produces two samples, approximately 0.5 and 0.317. Their sum is about 0.817, so a constant signal through the resulting convolution settles about 1.76 dB below the unity gain of the original impulse despite the documented level preservation.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts, packages/audio/src/resample.ts
- size: function
- cause: rate scaling does not account for truncated interpolation at the buffer edges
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

<!-- done: 8 findings, files read: 11 -->
