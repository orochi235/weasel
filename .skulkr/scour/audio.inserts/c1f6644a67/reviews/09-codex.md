## A disposed resume watch can reattach gesture listeners
- where: packages/audio/src/resumeWatch.ts:55 (onStateChange)
- scenario: A suspension hook disposes its watch while handling the state change. Dispose removes the listeners, then the suspended branch arms them again and later gestures call unlock on the disposed owner.
- evidence: read
- severity: low
- fix: packages/audio/src/resumeWatch.ts
- size: line
- cause: listener registration after a reentrant hook
- confidence: sure

## A throwing effect disposer strands the remaining effects and pending settled promises
- where: packages/audio/src/inserts.ts:173 (dispose)
- scenario: Dispose a chain with an insert fade in flight, a pending settled() call, and two effects whose first dispose hook throws. The pump has stopped and the order has been cleared when the first hook throws. The second slot stays wired internally, the pending promise never resolves, and another dispose returns immediately.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: teardown aborts before all slots and waiters are handled
- confidence: sure

## A throwing effect disposer interrupts clear before it removes the remaining slots
- where: packages/audio/src/inserts.ts:161 (clear)
- scenario: On a running context configured with fadeMs: 0, clear a chain with two effects and a throwing dispose hook on the first. The pump finishes the first removal and propagates the error, so clear never calls remove on the second effect and its audio stays in the route.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: clear stops on the first teardown exception
- confidence: sure

## Fresh effect wrappers around one node bypass exclusive insert ownership
- where: packages/audio/src/inserts.ts:146 (add)
- scenario: Wrap a waveshaper twice using the documented single-node effect form and add both wrappers to the same chain. They pass the WeakSet check, and the inter-slot link feeds the waveshaper output back to itself through gains. Web Audio mutes the delay-free cycle. Adding the two wrappers to different buses also lets the shared node mix their inputs and send them to both buses.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts, packages/audio/src/insertSlot.ts
- size: design
- cause: ownership keyed by wrapper identity instead of effect endpoints
- confidence: sure

## A looping sample is counted as a short hit in the pattern's voice limit estimate
- where: packages/audio/src/patternLoad.ts:50 (patternVoicePeaks)
- scenario: Put a hit with loop: true at step zero of a repeating four-step pattern. The player forwards loop to engine.play, so each pass adds a voice that keeps playing until stopped or stolen. The estimator charges one step by default and returns a finite peak for load that grows every pass.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternLoad.ts
- size: design
- cause: finite hit duration assumed for a looping source
- confidence: sure

## Stopping from the detune callback can leave the current step's voices running
- where: packages/audio/src/patternPlayer.ts:146 (playStep)
- scenario: A detune function calls player.stop() on the first event of a chord. Stop clears and releases the voices it knows, then playStep submits the current note and the rest of the chord after the stop. A looping sample submitted this way can play indefinitely.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: function
- cause: no run guard around reentrant event callbacks
- confidence: sure

## A tempo change during event booking can split the gate and step timing
- where: packages/audio/src/patternPlayer.ts:250 (fire)
- scenario: A detune function calls setTempo(60) while booking a step at 120 BPM. playStep has already captured the 125 ms step size and uses it for event timing and gates. fire then reads the new 250 ms size and puts the next step 250 ms away, although the documented change applies from the next unbooked step.
- evidence: read
- severity: low
- fix: packages/audio/src/patternPlayer.ts
- size: line
- cause: step duration sampled twice across caller code
- confidence: sure

## Triangle glides cross an abrupt amplitude change at the harmonic cutoff
- where: packages/audio/src/oscillator.ts:45 (triangle)
- scenario: Glide a worklet triangle through 375 Hz at 48 kHz, where dt crosses 1/128. The low side uses a triangle peaking at 1. The upper side sums the admitted odd harmonics, whose peak at phase 0.25 is only slightly lower. The dropped harmonics change the value immediately at the crossing instead of fading out.
- evidence: read
- severity: low
- fix: packages/audio/src/oscillator.ts
- size: design
- cause: hard switch between waveform implementations
- confidence: sure

## A null timer handle prevents stop from canceling the scheduler pass
- where: packages/audio/src/scheduler.ts:140 (stop)
- scenario: Use a timer adapter with a single active timeout that returns null and clears its timeout on clearTimer(null), which the declared unknown handle type allows. Start the scheduler, queue work outside lookahead, then stop it. The timeout survives and pass still invokes fireDue, so queued callbacks can fire while stopped.
- evidence: read
- severity: low
- fix: packages/audio/src/scheduler.ts
- size: function
- cause: valid timer handle doubles as the unarmed sentinel
- confidence: sure

## Disposing the engine in a scheduled callback still lets its due siblings run
- where: packages/audio/src/scheduler.ts:106 (fireDue)
- scenario: Schedule two engine callbacks inside the same lookahead window. The first disposes the engine. Disposal stops and clears the scheduler, but the second callback is already in the local due array and still runs against a disposed engine. The engine promises that disposal prevents booked callbacks from firing.
- evidence: read
- severity: medium
- fix: packages/audio/src/scheduler.ts, packages/audio/src/createAudioEngine.ts
- size: function
- cause: detached due batch survives terminal shutdown
- confidence: sure

## Files read

packages/audio/src/insertRoute.ts
packages/audio/src/insertSlot.ts
packages/audio/src/inserts.ts
packages/audio/src/lerp.ts
packages/audio/src/liveVoice.ts
packages/audio/src/oscillator.ts
packages/audio/src/param.ts
packages/audio/src/patchCheck.ts
packages/audio/src/patternLoad.ts
packages/audio/src/patternPlayer.ts
packages/audio/src/pbt.fixture.ts
packages/audio/src/periodicWave.ts
packages/audio/src/pitch.ts
packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts

<!-- done: 10 findings, files read: 15 -->
