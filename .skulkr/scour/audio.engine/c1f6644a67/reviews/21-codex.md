## The analyser clips individual samples before measuring RMS
- where: packages/audio/src/analyser.ts:74 (createAnalyserTap.level)
- scenario: Tap a bus mixing two in-phase signals whose sum is a sine with a 1.2 peak. Its RMS over full periods is about 0.85, within the advertised 0..1 range, but clipping each sample above unity before squaring gives a lower reading. The advertised RMS and range can both be preserved by limiting the final RMS.
- evidence: read
- severity: low
- fix:
- size: line
- cause: limiting before aggregation
- confidence: sure

## Closing a supplied context leaves scheduled callbacks retained indefinitely
- where: packages/audio/src/createAudioEngine.ts:283 (createAudioEngine)
- scenario: Book a future callback and independently close the supplied context while retaining the engine. The close hook stops the scheduler, whose stop contract preserves the queue. The engine also keeps accepting schedule calls at line 319. These callbacks can never fire or be released by a scheduler pass, and repeated bookings continue to grow the queue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permanent close handled as a restartable scheduler stop
- confidence: sure

## The combined stream overload rejects URL options for a union-typed source
- where: packages/audio/src/createAudioEngine.ts:69 (AudioEngine.stream)
- scenario: A playlist entry represented as a tuple union of [string, StreamUrlOptions] and [HTMLMediaElement, StreamOptions] cannot be passed as engine.stream(...entry). Each branch is valid at runtime, but the only combined overload takes StreamOptions, which forbids the URL branch's crossOrigin. The public signature should represent the two permitted argument pairs.
- evidence: read
- severity: low
- fix:
- size: design
- cause: combined overload loses the correlation between arguments
- confidence: likely

## A supplied timer can be paired with a clear function that cannot cancel it
- where: packages/audio/src/createAudioEngine.ts:219 (engineClock)
- scenario: An injected one-shot virtual clock returns a callback object or its own numeric ID, and the caller supplies only setTimer as the options allow. Disposal uses native clearTimeout on that handle, leaving the pending callbacks in the virtual clock. With numeric IDs it can also cancel an unrelated native timeout with the same ID. A custom handle needs the matching clear function.
- evidence: read
- severity: medium
- fix: packages/audio/src/types.ts, packages/audio/src/inserts.ts
- size: design
- cause: independent fallback for an opaque timer handle
- confidence: sure

## Mutating the last listener point silently splits the positions used by existing and new voices
- where: packages/audio/src/createAudioEngine.ts:351 (createAudioEngine.setListener)
- scenario: Pass a mutable player position to setListener, then update its x coordinate in the game loop before the next listener setter call. A newly launched positional voice reads the changed coordinate through the saved object, while existing voices retain the pan and gain computed on the last setter call. The listener's effective position should follow the same update boundary for both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: borrowed listener state with eager updates to existing voices
- confidence: sure

## Rewriting a buffer voice's current rate discards its known end time
- where: packages/audio/src/createAudioEngine.ts:118 (bufferStarter)
- scenario: On a two-voice bus using quietest stealing, play a short loud buffer and a longer quiet buffer. Write the loud buffer's current rate again with setRate(1), as a playback control can when syncing its settings. Book a third voice inside the lookahead for just after the loud buffer naturally ends. The planner now sees the loud buffer's end as Infinity and schedules an unnecessary cut of the quiet voice. The natural ended event can revoke the cut only if its main-thread handler runs before the cut time.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: function
- cause: unconditional invalidation of the buffer end estimate
- confidence: sure

## Replacing a bypass ramp while suspended can leave settled waiting for a canceled ramp
- where: packages/audio/src/insertPump.ts:105 (createInsertPump.hold)
- scenario: Bypass a settled slot, suspend the context halfway through the bypass fade, then toggle it back while suspended. The second toggle writes both gains immediately and cancels the old automation. A new settled() call still waits on the first toggle's heldUntil, which can never arrive while the context stays suspended. The graph already matches the edit.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: design
- cause: anonymous high-water deadline cannot be replaced when its ramp is canceled
- confidence: sure

## Queued moves can fade an older move before the newest move
- where: packages/audio/src/insertPlan.ts:70 (nextStep)
- scenario: With A, B, C and D connected in that order, add E at the end to put a fade in flight. During that fade move C to the front, then move D to the front. The next plan keeps A, B and E, so both C and D must leave. It fades C first because it is earlier in the live graph, even though the slot contract specifies most recently moved first. This changes which effect remains audible during the first fade.
- evidence: read
- severity: low
- fix:
- size: line
- cause: live-order selection among displaced slots
- confidence: sure

## A multichannel impulse accepted by the impulse builder can throw in the reverb factory
- where: packages/audio/src/effects.ts:107 (createReverbEffect)
- scenario: A surround-audio caller requests a six-channel impulseResponse and passes the resulting valid AudioBuffer as the reverb impulse. The impulse builder accepts six channels, but ConvolverNode.buffer only accepts one, two or four. The public reverb option describes an ordinary loaded or synthesized buffer and omits this restriction, including on the resampling path, which preserves channel count.
- evidence: read
- severity: low
- fix: packages/audio/src/impulse.ts
- size: design
- cause: missing convolver channel-count contract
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

<!-- done: 9 findings, files read: 11 -->
