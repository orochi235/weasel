# @weasel-js/audio

## 2.1.0

### Minor Changes

- 58824ee: `checkOscillatorWave` throws on a wave `createOscillatorNode` cannot play, partials included, so a caller can refuse one before building.
  
  <!-- entry: api -->
- 64d93f9: `engine.disposed()` says whether `dispose()` has run on the engine.
  
  <!-- entry: api -->
- 72c8733: `engine.free(sound)` and `SoundCache.free` let go of a loaded, decoded, or registered sound's buffer, and `engine.dispose()` now frees every one.
  
  A voice already playing a freed sound plays on; one that comes due later drops as `unready`. `SoundCache.clear()` frees every handle at once.
  
  <!-- entry: api fix -->
- 38a962f: `AudioGraph.check(patches)` throws the structural error `apply` would throw for a batch, without changing the graph.
  
  An `apply` that throws after a passing `check` has landed every patch, and only a source's start or a param write failed.
  
  <!-- entry: api -->
- dca71db: A score's chord progression carries on across a cue change instead of jumping back to the tonic.
  
  Only the layers start building again. `scoreBar` takes an optional fourth argument, the bars its layers have built over, which defaults to `bar`.
  
  <!-- entry: fix api -->
- 936a4b2: A voice stopped before its `when` leaves the scheduler's queue at once, rather than staying booked until its time, and `Scheduler.schedule` returns a cancel for the one event it booked.
  
  <!-- entry: fix api -->

### Patch Changes

- 46741b9: A fade or insert crossfade canceled while its context is suspended stays canceled, rather than finishing once the context resumes.
  
  <!-- entry: fix -->
- 7bd7e5c: An insert crossfade or graph fade waits out a context the OS has interrupted, as it waits out a suspension.
  
  <!-- entry: fix -->
- 7fd3f68: `AnalyserTap.dispose()` no longer throws when the tapped node was disconnected first.
  
  <!-- entry: fix -->
- e02f7b1: `engine.analyser('')` taps the bus named `''` rather than the master.
  
  <!-- entry: fix -->
- 21f448f: `biquadCoefficients` gives the flat gain a `BiquadFilterNode` runs with its frequency at 0 Hz or below, or at Nyquist or past it (a lowpass at 0 Hz passes nothing, one at Nyquist passes everything), where it used to nudge the frequency just inside the band and draw a curve the node does not produce. Worklet synth voices whose filter envelope sweeps to either end now sound as node voices do. It throws a `RangeError` on a `NaN` frequency, Q or gain rather than returning `NaN` coefficients.
  
  <!-- entry: rank=-5 fix -->
- 13d6369: Brown noise now keeps falling 6 dB an octave down to about 20 Hz, where it used to flatten out below about 150 Hz, so it carries more bass at the same level.
  
  <!-- entry: fix -->
- e4f9b1b: A bus muted or soloed out partway through a `setGain` ramp resumes that ramp to its original end when heard again.
  
  <!-- entry: fix -->
- e4f9b1b: `BusHandle.setGain(v)` with no ramp steps the bus to `v` at once, even while a ramp to `v` is in flight.
  
  <!-- entry: fix -->
- 11d5309: An engine built on an `AudioContext` that is already closed adds no gesture listeners to `window`.
  
  <!-- entry: fix -->
- c7863bd: `dispose()` calls `onDone` for a sounding worklet voice, as it does for a voice on nodes.
  
  <!-- entry: fix -->
- bc6f6de: An effect built with a non-finite option throws the package's `RangeError` rather than the browser's `TypeError`.
  
  <!-- entry: fix -->
- 5c0ae79: `AudioEngine.dispose()` finishes tearing everything down when a graph node's dispose hook throws, then rethrows that error.
  
  <!-- entry: fix -->
- 8d5250d: `resolveEnvelope` throws a `RangeError` on a time or sustain that is not finite, rather than returning `NaN` that every level read from it carried, and `envelopePoints` throws one on a gate below zero or not finite, rather than returning breakpoints that run backward in time.
  
  <!-- entry: rank=-5 fix -->
- 0b62965: A note or noise whose filter has no `frequency` now throws a `RangeError` at the call, rather than failing when it comes due.
  
  <!-- entry: fix -->
- ae25026: Playing a sound after `free()` warns that it was freed, rather than that the engine never loaded it, and no longer uses up the one warning for a handle from another engine.
  
  <!-- entry: rank=-5 fix -->
- 241fe4f: An audio graph's `check` and `apply` now refuse a `set` patch whose value or ramp is not finite before changing anything, instead of `check` passing and `apply` throwing partway.
  
  <!-- entry: fix -->
- a4cf05a: A graph connection whose node refuses to be wired throws from `connect` and leaves no edge behind, so `settled`, `disconnect`, and a later `connect` work as before.
  
  <!-- entry: fix -->
- 02a9232: `AudioGraph.dispose` now finishes tearing the graph down when the context suspends or is interrupted during its fade, instead of waiting for the context to run again.
  
  <!-- entry: fix -->
- d0f9892: `AudioGraph.dispose` now releases every def, disconnects from the destination, and wakes `settled()` even when one def's `stop` or `dispose` throws; the first error is rethrown after.
  
  <!-- entry: fix -->
- b63e927: An audio graph's crossfades and output fades no longer click when a suspended context resumes mid-fade. The fade finishes after the resume rather than being cut.
  
  <!-- entry: fix -->
- e70ff1a: An audio graph's `settled()` no longer resolves while a connection's fade-in is frozen part-open by a suspended context; it waits for the fade to finish after the resume, as a closing connection already did.
  
  <!-- entry: fix -->
- 64d1507: An audio graph still cuts and disposes a replaced or removed def whose `stop` throws, and runs every other release step; the first error is rethrown after.
  
  <!-- entry: fix -->
- 38acf91: An audio graph's `start` while it plays starts again each source whose last start threw; running sources are left alone.
  
  <!-- entry: fix -->
- 1ff1dff: An audio graph's `stop` now stops every source and wakes `settled()` even when one source's `stop` throws; the first error is rethrown after.
  
  <!-- entry: fix -->
- 70fe602: An audio graph releases every removed node whose edges have faded out, and wakes `settled()`, even when one node's `dispose` throws; the first error is rethrown after.
  
  <!-- entry: fix -->
- ddc685b: An insert effect that cannot be wired into a bus, such as one built on another context, makes `add` throw and leaves the chain as it was.
  
  <!-- entry: fix -->
- 94e0d6d: Insert edits queued behind a removed insert whose `dispose` throws still apply, and `settled()` still resolves.
  
  <!-- entry: fix -->
- 769d51f: `inserts.add` throws for an effect already in another bus's insert chain, as it does for one already in the same chain.
  
  <!-- entry: fix -->
- 6c51505: Adding or removing an insert effect no longer clicks when a suspended context resumes mid-crossfade. The crossfade finishes after the resume, and `inserts.settled()` resolves once it does.
  
  <!-- entry: fix -->
- 8e45646: Moving an insert later in a bus's chain crossfades only that insert out and back in, rather than pulling every insert it passes out of the signal for the length of the move.
  
  <!-- entry: rank=-5 fix -->
- ddc685b: An insert chain's `add` and `moveTo` throw a `RangeError` on a NaN index, rather than putting the effect first.
  
  <!-- entry: fix -->
- 08d38d7: Disposing a bus whose insert fade is short enough to end at once (under a microsecond) cancels the crossfade it started next, rather than leaving that crossfade's timer to fire on links already torn down.
  
  <!-- entry: rank=-5 fix -->
- b1d908b: The voice kernels and `renderNote`/`renderNoise` throw a `RangeError` for a gain that is not finite, as `playNote` does.
  
  <!-- entry: fix -->
- 9084907: A node-built `playNote` or `playNoise` that starts late plays its whole attack and gate from when it starts.
  
  <!-- entry: fix -->
- 5db925c: Linear spatial rolloff reads a `rolloffFactor` above 1 as 1, as a `PannerNode` does, so gain reaches its floor at `maxDistance` rather than before it.
  
  <!-- entry: fix -->
- 72b20b8: `spatialize`'s linear rolloff stops falling at `maxDistance`, as a `PannerNode`'s does, holding `1 − rolloffFactor` beyond it.
  
  <!-- entry: fix -->
- f1af1e5: `load`, `loadAll` and `decode` on a disposed engine now reject without fetching or decoding, and `register` throws, as `analyser` and `graph` already did.
  
  <!-- entry: fix -->
- 38b1c64: `loadAll` returns a record with no prototype, so a misspelled key such as `sounds.constructor` reads `undefined` rather than an `Object.prototype` member.
  
  <!-- entry: fix -->
- 53a9524: `renderNoise` and `createNoiseKernel` keep noise loops for the 8 most recently used colors and sample rates, not every one ever asked for.
  
  <!-- entry: fix perf -->
- 21729f0: An `onLate` callback that throws is logged, and the scheduler still fires every event due and keeps running.
  
  <!-- entry: fix -->
- 7398a86: A gain, rate, detune or pan past float32 range throws a `RangeError` at the call and is not kept, rather than throwing from the `AudioParam` after canceling a ramp in flight.
  
  <!-- entry: fix -->
- b2f9224: A note whose partial gains sum past the largest double now plays them at their relative levels instead of in silence.
  
  <!-- entry: fix -->
- c1cfa9f: A pattern player's `setDetune` and its `detune` option throw a `RangeError` on a number that is not finite, and `setDetune` keeps the detune it had.
  
  <!-- entry: fix -->
- 6d3b73d: A pattern length set with `setEvents` from `beforeStep` applies to that step: it plays and reports the step's place in the new length, and a pattern that does not loop ends there if the new length is already past.
  
  <!-- entry: fix -->
- 7dcc1e3: `patternLength` throws a `RangeError` on a `stepsPerBeat` that is not a whole number, 1 or more.
  
  <!-- entry: fix -->
- d65fd75: `patternVoicePeaks` throws a `RangeError` on an event that sounds for a time that is not finite or is `NaN`, such as a looping hit whose `hitMs` is `Infinity`.
  
  <!-- entry: fix -->
- ba2b7b7: `patternVoicePeaks` and `patternLength` throw a `RangeError` for an event step that is not finite, as the pattern player does.
  
  <!-- entry: fix -->
- 64d93f9: A pattern player and a score report `isPlaying()` false once their engine is disposed. `start()` on a disposed engine leaves them stopped.
  
  <!-- entry: fix -->
- e7f64bc: A pattern player's or score's `stop()` releases its voices after a pass that does not loop has ended.
  
  <!-- entry: fix -->
- 861e90d: A pattern player's `setTempo` called between steps starts the next step where the last one ends, at the length its notes were gated to, then plays on at the new tempo.
  
  <!-- entry: fix -->
- 20d4a2a: A pattern player's `setTempo`, called from a scheduler callback due beside its next step, no longer plays every step twice.
  
  <!-- entry: fix -->
- 3df9ccb: `engine.play(undefined)`, as from a misspelled `loadAll` key, drops the voice as `unready` with a warning.
  
  <!-- entry: fix -->
- 6fb6963: A gain ramp asked for in the same task as `play` or a step write fades from the level just set.
  
  <!-- entry: fix -->
- e669cfa: `createAudioEngine` throws a `RangeError` on an unknown `steal` policy, and `setListener` on an unknown `rolloff`.
  
  <!-- entry: fix -->
- 8e7265d: `createAudioEngine` refuses an empty `buses` or a `voiceLimit` under 1 before making an `AudioContext` of its own. A refused call leaves no running context behind.
  
  <!-- entry: fix -->
- 712caad: `createAudioEngine` throws on a bus name given twice in `buses`. Before, the repeat left an unreachable fader wired to the master.
  
  <!-- entry: fix -->
- e1a1403: `engine.stream` stops an element's earlier stream when the new one starts, so one stopped or dropped first leaves it playing.
  
  <!-- entry: fix -->
- 0289be8: `createAudioEngine` and `createScheduler` throw a `RangeError` on a tick interval that is not shorter than the lookahead, which would play every booked event late.
  
  A `lookahead` of 0, or one at or under the default 25 ms `tickInterval`, now throws; give a lookahead longer than the interval.
  
  <!-- entry: fix behavior -->
- d83986b: `createScore` now throws a `RangeError` at the call on a gain that is not a finite number or a tonic that is not finite, rather than failing every step once the score plays.
  
  <!-- entry: fix -->
- 8a892fa: A score keeps its own copy of each mood it is given, so editing that object afterward no longer changes the moods it reports or slips a NaN past its check.
  
  <!-- entry: fix -->
- 530e0bb: A score given a new mood after `start(when)` but before its first bar is booked now plays and reports that mood from bar 0.
  
  <!-- entry: fix -->
- ef93105: A score mood with an axis missing or not a number now throws a `RangeError` where it is given, rather than leaving the score silent and erroring on every step.
  
  <!-- entry: fix -->
- 428ded3: A score whose first bar is skipped whole by a stall reports and plays the bar it lands in, rather than bar 0.
  
  <!-- entry: fix -->
- 410ce29: `setPan` on a voice played with a `position` drops that position's distance attenuation too. The voice then plays at its own gain, like any panned voice.
  
  <!-- entry: fix -->
- c8e2264: A sound handle passed to an engine that did not load it is dropped with a warning, rather than playing that engine's sound.
  
  <!-- entry: fix -->
- a5fc39e: `stopAll()` reports a worklet voice the audio thread already started through `onDone`, not as dropped. This matches `stop()` and `cancelKey()`.
  
  <!-- entry: fix -->
- f98648d: A stream's rate is now clamped to 1/16–16, so a rate outside it no longer makes the element throw at start or from `setRate`.
  
  <!-- entry: fix -->
- d74dbaa: A stream voice ends, calling `onDone` and freeing its voice slot, when its element is paused outside the engine: by its controls, the page, or the OS's media keys.
  
  <!-- entry: fix -->
- d32c6cd: `engine.stream` called without `loop` now leaves the element's own `loop` setting as it is, rather than turning looping off.
  
  <!-- entry: fix -->
- c539403: `stream(url)` loads its media only once the play is accepted, so a play that throws or is dropped downloads nothing.
  
  <!-- entry: fix -->
- 4968a71: `createAudioEngine` throws a `RangeError` on a `synthVoices` other than `'nodes'` or `'worklet'`, as it does for an unknown `steal`, rather than playing every synth voice on nodes.
  
  <!-- entry: rank=-5 fix -->
- 99f8f6e: When the tick timer's worker fails, its pending timers now fire when their delay runs out, rather than waiting their whole delay again.
  
  <!-- entry: fix -->
- 2deb39c: `createTickTimer().setTimer` waits out a delay past 2^31 − 1 ms and never fires on `Infinity`.
  
  <!-- entry: fix -->
- 2925ec3: `createAudioEngine` and `createVoicePool` throw a `RangeError` on a voice limit that is not a whole number, such as `2.5` or `Infinity`.
  
  A fractional limit had let one voice more than it sound before stealing.
  
  <!-- entry: fix behavior -->
- a3b0f00: `patternVoicePeaks` throws a `RangeError` on a `lookahead` that is negative or not finite, as the engine does, rather than reporting a wrong peak.
  
  <!-- entry: fix -->
- cae04a7: `patternVoicePeaks` returns a null-prototype object, so a bus the pattern does not use reads `undefined`.
  
  <!-- entry: fix -->
- 24bd894: With `synthVoices: 'worklet'`, an `onDone` that throws no longer cuts `engine.dispose()` short.
  
  <!-- entry: fix -->
- a225683: A worklet or offline noise voice whose rate and detune overflow plays at the clamped tune a node voice plays, rather than filling its bus with `NaN`.
  
  <!-- entry: fix -->
- 805c96a: `createDelayEffect` given a `maxTime` under 250 ms and no `time` opens the line at `maxTime`, rather than throwing on its own default.
  
  <!-- entry: fix -->
- a24b1a0: Scheduling a future voice preserves sounding voices until the scheduled handoff.
  
  <!-- entry: fix -->
- a24b1a0: Offline audio includes the final sample of notes ending between samples.
  
  <!-- entry: fix -->
- a24b1a0: Noise voices reject invalid sample rates.
  
  <!-- entry: fix -->
- a24b1a0: Extreme glide endpoints stay finite during interpolation.
  
  <!-- entry: fix -->
- a24b1a0: Voice pools keep their configuration when callers edit the original options.
  
  <!-- entry: fix -->
- a24b1a0: The lateness callback documentation includes the worklet fallback.
  
  <!-- entry: fix -->
- a24b1a0: Worklet voices accept patches with function-valued metadata.
  
  <!-- entry: fix -->
- a24b1a0: A voice remains cancellable after catch-up reschedules its start.
  
  <!-- entry: fix -->
- a24b1a0: Active filters keep their original settings when callers edit a reused patch.
  
  <!-- entry: fix -->
- a24b1a0: Catch-up on a stopped voice leaves other voices playing.
  
  <!-- entry: fix -->
- a24b1a0: The voice-pool documentation describes when onDrop fires.
  
  <!-- entry: fix -->
- a24b1a0: Noise rendering keeps sample lookup in range with custom random generators.
  
  <!-- entry: fix -->
- a24b1a0: Quietest-voice stealing accounts for fades and release envelopes.
  
  <!-- entry: fix -->
- a24b1a0: Expired worklet voices leave active voices playing.
  
  <!-- entry: fix -->
- a24b1a0: A voice that fails to start leaves active voices playing.
  
  <!-- entry: fix -->
- a24b1a0: Extending a worklet voice's stop fade lets the fade finish.
  
  <!-- entry: fix -->
- ec09b2e: Queued node voices allocate their gain and panner when the scheduler dispatches them.
  
  <!-- entry: fix perf -->
- 790025b: `patternVoicePeaks` returns at once for a looped event that rings for many passes, rather than running out of memory on a very long release or `hitMs`.
  
  <!-- entry: fix perf -->
- 3408c67: A voice released before its `when` is canceled with `onDrop('stopped')` every time, including inside the scheduler's lookahead, rather than sometimes playing its release tail.
  
  <!-- entry: fix behavior -->
- acb004f: Playing on a bus the engine does not have throws before the context is unlocked and after dispose too, rather than dropping the voice as `locked` or `disposed`.
  
  <!-- entry: fix -->

## 2.0.0

### Major Changes

- 2395f92: The audio engine's `stopKey(key)` is `cancelKey(key)`, the name of the play option it reads and of the animator's method that does the same.
  
  ```ts
  // Before
  engine.play('hit', { cancelKey: 'sfx-hit' });
  engine.stopKey('sfx-hit');
  
  // After
  engine.play('hit', { cancelKey: 'sfx-hit' });
  engine.cancelKey('sfx-hit');
  ```
  
  <!-- entry: breaking api -->
- 8ec33cf: Audio's constant tables are `PARTIAL_PRESETS`, `SCORE_CUES` and `SCORE_MODES`, in SCREAMING_CASE like the rest.
  
  They were `partialPresets`, `scoreCues` and `scoreModes`.
  
  ```ts
  // before
  const bell = partialPresets.bell;
  // after
  const bell = PARTIAL_PRESETS.bell;
  ```
  
  <!-- entry: breaking api -->
- bf69022: Audio's graph node factories are spelled `create…Node`, like `createGainNode`.
  
  `filterNode`, `delayNode`, `reverbNode`, `compressorNode` and `insertNode` are `createFilterNode`, `createDelayNode`, `createReverbNode`, `createCompressorNode` and `createInsertNode`.
  
  Their arguments are unchanged.
  
  ```ts
  // before
  const delay = delayNode(ctx, { time: 250 });
  // after
  const delay = createDelayNode(ctx, { time: 250 });
  ```
  
  <!-- entry: breaking api -->
- e3f3d97: audio's deprecated `Vec2` type is removed; use `SpatialPoint`, which takes the same `x` and `y` and an optional `z`.
  
  ```ts
  // before
  import type { Vec2 } from '@weasel-js/audio';
  // after
  import type { SpatialPoint } from '@weasel-js/audio';
  ```
  
  <!-- entry: breaking -->
- 73ed793: A pattern player, a score and an audio graph answer `isPlaying()`, as a voice handle does, in place of `playing()`.
  
  ```ts
  // Before
  if (pattern.playing()) pattern.stop();
  
  // After
  if (pattern.isPlaying()) pattern.stop();
  ```
  
  <!-- entry: breaking api -->
- 8f614dd: `PatternLoadOptions` is `PatternVoicePeaksOptions`, named for `patternVoicePeaks`, which takes it.
  
  ```ts
  // before
  const opts: PatternLoadOptions = { tempo: 120 };
  // after
  const opts: PatternVoicePeaksOptions = { tempo: 120 };
  ```
  
  <!-- entry: breaking api -->
- dba05ed: `scoreParams` is `resolveScoreMood` and its result type `ScoreSettings`; "params" is the kit's word for the settings-editing surfaces.
  
  ```ts
  // before
  const settings: ScoreParams = scoreParams(mood);
  // after
  const settings: ScoreSettings = resolveScoreMood(mood);
  ```
  
  <!-- entry: breaking api -->
- 9bc4172: `Acquisition` is `VoiceAcquisition`, the result of `VoicePool.acquire`, named beside `VoicePool` and `VoiceRecord`.
  
  ```ts
  // before
  const got: Acquisition = pool.acquire(record);
  // after
  const got: VoiceAcquisition = pool.acquire(record);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 78aa95d: `checkWave`, `checkFilterType` and `checkNoiseColor` are exported.
  
  A caller can refuse a wave, filter type or noise color before building the node that would throw on it.
  
  <!-- entry: api -->
- 78a0bd6: `createPatternPlayer` takes `beforeStep`, called before a step's events are booked, so events and a tempo set there apply to that step.
  
  ```ts
  createPatternPlayer(engine, {
    tempo: 120,
    beforeStep(step, when, count) {
      if (step === 0) player.setEvents(nextBar());
    },
  });
  ```
  
  <!-- entry: api new -->
- df2ae04: `Timers`, the timer pair `InsertChainOptions` and `AudioGraphOptions` take, is exported from `@weasel-js/audio`.
  
  <!-- entry: rank=-1 api -->

### Patch Changes

- 3edbcb1: `createAudioEngine` throws a `RangeError` on a `lookahead`, `tickInterval` or `insertFadeMs` it could not run with.
  
  That is a lookahead or fade that is negative or not finite, or an interval not above 0 and at most 2^31 − 1 ms. `createScheduler`, `createInsertChain` and `createAudioGraph` refuse the same of their own options. A NaN lookahead fired nothing, an infinite interval ran passes back to back, and a NaN fade left an insert chain half wired.
  
  <!-- entry: fix -->
- 92c64fe: `stop(fadeMs)` fades a voice that is releasing or already fading from where it is, rather than cutting it dead.
  
  `release()` on a fading voice leaves it to its fade, too.
  
  <!-- entry: fix -->
- daccd3c: A non-looping file source stopped after it played to its end starts again from the top, even when its end had not yet been reported.
  
  <!-- entry: fix -->
- 9a73a90: Voice filters, `createFilterEffect`, `createFilterNode`, and `biquadCoefficients` throw a `RangeError` on an unknown filter `type`.
  
  <!-- entry: fix -->
- 9a9fbab: A linear glide ends on its target frequency exactly.
  
  <!-- entry: fix -->
- aca518c: An audio graph's `add` and `replace` throw on a def the graph already holds: each node takes a def of its own.
  
  <!-- entry: fix -->
- 67c3b2c: `createAudioGraph` throws a `RangeError` on a `fadeMs` that is not finite or is below 0.
  
  <!-- entry: fix -->
- ecf98ab: `createOscillatorNode` throws a `RangeError` on a non-finite `frequency` when it is built, as `createGainNode` does.
  
  <!-- entry: fix -->
- 193c9dc: An audio graph's `settled()` waits for a new connection to finish fading in, as it waits for the output's fade-in.
  
  <!-- entry: fix -->
- ecf98ab: A graph source whose `start` throws no longer keeps the sources after it from starting. `start()` starts the rest, leaves that one stopped so a later start retries it, and rethrows; `apply` goes on past it, as past a throwing `set`.
  
  <!-- entry: fix -->
- 4c1e42c: `playNote` and `createNoteKernel` throw a `RangeError` at the call on a harmonic `wave` that is empty or holds a level that is not finite.
  
  <!-- entry: fix -->
- ad37a86: An insert chain's `settled()` resolves at once once its bus graph is disposed, even when the dispose came mid-crossfade.
  
  <!-- entry: fix -->
- 1ed1116: `playNoise` and `createNoiseNode` throw a `RangeError` on a noise color other than `white`, `pink`, or `brown`.
  
  <!-- entry: fix -->
- 6eb73fc: `createOscillatorNode` throws a `RangeError` on an unknown wave name, an empty or non-finite harmonic wave, or partials.
  
  <!-- entry: fix -->
- f9a83f5: A pattern player keeps playing past an event that throws at its play call: the rest of that step sounds and later steps are booked.
  
  Such an event is one with an unreadable pitch or an unknown bus, say. The error still reaches the console through the scheduler.
  
  <!-- entry: fix -->
- 1f5fce4: `createPatternPlayer` and `setEvents` throw a `RangeError` on an event whose `step` is not finite, which was never played.
  
  <!-- entry: fix -->
- 1187c1d: Harmonic waves are cached per context up to the 64 most recently played, so a timbre varied note by note stays bounded.
  
  Levels that differ only in scale share one wave.
  
  <!-- entry: fix perf -->
- 1006f01: `patternVoicePeaks` counts a bus named `__proto__` as its own entry.
  
  <!-- entry: fix -->
- d62b081: Restreaming an element leaves its current stream playing when the new `stream` call throws or is dropped.
  
  A call naming an unknown bus, or made while the context is locked or the engine disposed, used to stop the music first.
  
  <!-- entry: fix -->
- 577483a: A score plays a bar's own events from the first step booked in it, even when a stall skipped the bar line.
  
  A mood set late in a bar now lands on the next bar line too.
  
  <!-- entry: fix -->
- 5d46bea: `createScore`, `setMood`, `readScoreCue` and `resolveScoreMood` throw a `RangeError` on a mood with a NaN axis, and `setMood` keeps the mood it had.
  
  A NaN axis used to throw a `TypeError` at every bar line of a running score, which then replayed its last bar.
  
  <!-- entry: fix -->
- 5fad4f9: A second engine on the same `AudioContext` can stream a media element an earlier engine streamed, as after a remount that rebuilds the engine.
  
  <!-- entry: fix -->
- 5161d64: `stream` throws a `RangeError` at the call on an `offset` that is negative or not finite, and leaves the element's current stream playing.
  
  <!-- entry: fix -->
- 013e9cb: `playNote` and `playNoise` throw a `RangeError` at the call on a patch number their voice could not play.
  
  That is a `duration` or glide `ms` that is negative or not finite, a non-finite envelope time or sustain, filter number or partial gain, or a partial decay of `Infinity`. `createNoteKernel` and `createNoiseKernel` refuse the same. Such a voice used to drop as `failed` when it came due, or mix NaN into its bus under `synthVoices: 'worklet'`.
  
  <!-- entry: fix -->
- 6b1a5a6: `AudioEngine.unlock()` resolves, rather than rejecting, when `dispose()` closes the context during its resume.
  
  <!-- entry: fix -->
- 9629632: A voice's `rate`, and `setRate` on its handle, throw a `RangeError` on 0 or below, as they do on a rate that is not finite.
  
  A note's nodes threw a `TypeError` on one, and a noise voice under `synthVoices: 'worklet'` mixed NaN into its bus. A buffer voice at rate 0 or below is refused too; nothing replaces playing one frozen or backward.
  
  <!-- entry: fix behavior -->
- 426933f: `playNote` throws a `RangeError` at the call on a wave name other than `sine`, `square`, `sawtooth`, or `triangle`.
  
  <!-- entry: fix -->

## 1.19.1

No changes in this release.

## 1.19.0

### Patch Changes

- 2f08388: Audio filters stay finite at extreme gains and at very low lowpass or highpass Q, instead of filtering every sample to `NaN`. `biquadCoefficients`, used by worklet and offline voices, clamps gain to the ±1541 dB a `BiquadFilterNode` takes, as the node does.
  
  <!-- entry: rank=-5 fix -->
- eefb1a0: A delay insert and `delayNode` throw a `RangeError` for a longest time they cannot hold. That is 180000 ms or more, or a time that rounds to nothing in seconds; the browser's `NotSupportedError` no longer reaches the caller.
  
  <!-- entry: rank=-5 fix -->
- 9abfeda: A dropped voice's handle throws a `RangeError` for a non-finite gain, fade, rate, detune, pan or position, as a live handle does. A voice is dropped at the call when the engine was disposed or its context was not yet running.
  
  <!-- entry: rank=-5 fix -->
- 6b016f5: A Web Audio synth note gated exactly at the end of its attack, with no decay, reaches full level before it releases. It steps to its sustain and then releases, as `envelopeLevel` and the worklet voices do.
  
  <!-- entry: fix -->
- 3994bb8: A Web Audio synth note with no decay and a sustain below 1 rises to full level through its attack, then steps to its sustain. This matches the worklet voices, and a release during that attack no longer jumps the gain up.
  
  <!-- entry: fix -->
- 4920b0f: `envelopeLevel` is exactly 0 from `gate + release` on, where `envelopePoints` and the voice kernels end.
  
  <!-- entry: rank=-5 fix -->
- 944c448: An audio graph node can have a port named like an `Object.prototype` member, such as `toString`, `constructor` or `__proto__`.
  
  <!-- entry: rank=-5 fix -->
- 587a69e: An audio graph's `set` throws a `RangeError` for a value or ramp that is not finite, even on a node that is not sounding.
  
  <!-- entry: rank=-5 fix -->
- 6b016f5: A harmonic wave plays the same wave for levels near either end of the double range as for any others in the same ratio. Levels are scaled to a peak of 1 before use, so a worklet or offline voice no longer renders `NaN` and a node voice's `PeriodicWave` no longer stores `Infinity` or 0.
  
  <!-- entry: rank=-5 fix -->
- 0f566f9: `impulseResponse` throws a `RangeError` for a length, decay or channel count it cannot render. The length must be finite, the decay finite and rising no more than 770 dB, and the channel count a whole number above 0.
  
  <!-- entry: rank=-5 fix -->
- 233a559: `createMixNode` gives an input named `__proto__` its own port and level param.
  
  <!-- entry: rank=-5 fix -->
- e0ea2ba: A score keeps counting bars through a stall that skips steps, so it no longer repeats a bar or holds a new mood back. A bar whose first steps a stall skipped is reported at the first step it books, and `cueBar` counts any bars skipped. The pattern player's `onStep` gets a third argument, the steps since `start`, skips included.
  
  <!-- entry: fix api -->
- b37ae7a: A score's cue reading gives a mood within rounding of a cue's own mood wholly to that cue, instead of a `NaN` weight to every cue. This holds for `readScoreCue` and a score's `state().cue`.
  
  <!-- entry: rank=-5 fix -->
- 626d76d: `spatialize`, and so a spatial voice, keeps its gain and pan finite at the ends of the double range. A source past the double range is silent, or at whole gain with a rolloff factor of 0; a reference distance of 0 silences everything past it, as documented.
  
  <!-- entry: rank=-5 fix -->
- 6f8374d: Waiting on the audio clock for more than about 24.8 days ahead no longer rechecks the clock every millisecond.
  
  <!-- entry: rank=-5 fix -->
- 1840e27: `patternVoicePeaks` leaves out events on steps the pattern player never plays: past the pattern's `length`, or before step 0.
  
  <!-- entry: rank=-5 fix -->
- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->

## 1.18.2

### Patch Changes

- 99b8ada: Fixes to slews, color cycles, bus gains and the node raster host found by an audit of the motion and media packages.
  
  - `slewToward` and `createSlew` stay finite over a step of zero time. A direction with no rate jumps to the target whatever the step, and a limited one holds over a zero, negative or NaN step. Before, an unlimited direction over `dt` 0 answered NaN, and a slew kept that NaN from then on.
  - `cycleVertexColors` throws a `RangeError` for a `msPerCycle` that is not positive, before it installs anything. Before, 0 or NaN painted NaN colors, and a negative time turned the colors backward, which `direction: -1` does.
  - A bus's `setGain` throws a `RangeError` for a value or ramp that is not finite, and keeps the gain it had. Before, it kept a NaN gain, and every later mute or solo on any bus rewrote it and threw from a real `AudioParam`.
  - A voice's `setGain` refuses the same, by the same check, and keeps the level it had. Before, a NaN gain made every later `setPosition` on the voice throw.
  - A node raster host's `render` returns pixels whose `data.buffer` holds only them. Before, a small image was a view into Node's shared `Buffer` pool.
  - A node raster host disposed while its page is still opening rejects the render in flight as on a disposed host, rather than with the closed page's error.
- db5276d: Fixes to audio voices and patterns, clock syncing, timeline seeks, tween durations and the node raster host.
  
  - A voice's `gain`, `rate`, `detune`, `pan` and `position`, given to `play`, `playNote`, `playNoise` or `stream` or set on its handle, and the position `setListener` takes, throw a `RangeError` when not finite. Before, a real AudioParam threw after the voice had kept the value, and a worklet voice mixed NaN into its whole bus. This newly throws where a non-finite value used to be accepted.
  - `setListener` throws a `RangeError` on an option that is not finite (`refDistance`, `maxDistance`, `rolloffFactor`, `panWidth`, `right`). Before, it gave every positioned voice a NaN gain or pan.
  - A pattern player's `start` throws on a time that is not finite before it counts itself playing. Before, it threw from the booking and was left reporting `playing()` true with nothing booked, so a later `start` did nothing.
  - A full voice pool whose every voice scores NaN steals one, where it found no victim and threw.
  - A clock's `sync` throws a `RangeError` on a time that is not finite. Before, one such sync left `elapsed` NaN for good.
  - A timeline `seek` before 0 lands on 0, and one past `duration` with no laps left lands on `duration`. Before, `seek(-20)` reported `time()` as -20 and held the playhead at 0 for 20 ms before playing.
  - `animator.tween` throws a `RangeError` on an `ms` that is NaN, for a plain tween and a target tween alike. Before, the tween started and its first frame threw out of the animator's frame, stopping every other animation on every frame after.
  - `animator.stagger` throws a `RangeError` on a delay that is not finite, a numeric `Infinity` included, before any item starts. Before, that item never fired and the stagger never finished. A delay function is now asked for every index before the first item starts.
  - A node raster host whose page or browser has closed opens a new one for its next render, where it failed every render after.
- 7924629: Fixes to timeline seeks, the animator's frames, IK input, the audio scheduler and pattern player, and the node raster host.
  
  - A timeline seek past `duration` with laps left lands in the later lap at once: `time()` reads the time in that lap and its sampled tracks show it before the next frame. Before, `time()` read the raw time until the next frame, and a finished timeline that `setLoop` had given laps stayed past its end for good. A seek to the end samples at once too.
  - `hostAnimator`'s `tick` and `follow` throw `RangeError` on a time or rate that is not finite. Before, one such frame left every animation's time NaN and the animator stuck mid-frame.
  - `solveIk` throws `RangeError` on a `target`, `tip` or `pole` that is not finite, where it returned a pose with every chain joint's rotation NaN.
  - A decay on a target with `friction: 1` throws saying a coast on a target needs friction below 1, where it threw about damping the caller never gave. `DecayOptions.friction` documents its range as (0, 1].
  - A scheduled callback that stops and starts the audio scheduler no longer leaves two pass timers running, each firing every pass, one of them past the next `stop`.
  - A pattern player stopped and started again from its own `onStep` plays once from the new start. Before, the step it was on also booked its next step, so two step chains ran over one count.
  - `VoiceHandle.stop(fadeMs)` throws `RangeError` on a fade that is not finite, before touching the voice. Before, an infinite fade threw from the AudioParam and left the voice playing but marked as fading.
  - Every audio param write refuses a value or ramp that is not finite before canceling what is scheduled, so a refused write keeps the ramp in flight. A reverb or delay's `setMix` and `setFeedback` keep their old value when the write is refused.
  - A node raster host whose page crashed opens a new page for the next render. A crashed page stays open, so every render after it failed.

## 1.18.1

No changes in this release.

## 1.18.0

### Patch Changes

- bf2e0c3: Fix teardown gaps in storage and audio.
  
  - `createMemoryAdapter` no longer reports a change to a subscriber that unsubscribed while the change was on its way.
  - A record cache no longer sends a write made while its `close()` was still flushing.
  - `engine.analyser()` throws once the audio engine is disposed, as `engine.graph()` does, instead of handing out a tap nothing tracks.
  - The audio engine stops listening for unlock gestures once its context closes, rather than calling `resume()` on a closed context at every press.
- 6cd51e2: A clock whose `loop` is a fraction, such as 2.5, now counts its passes whole: it ends in pass 2, partway through, rather than reporting pass 1.5, and `shownInPass` places a time past such a run in its last pass.
  `createClock` given a reopened position now throws on a NaN time or rate, and on a negative rate for a clock that is not seekable, as a seek or a rate write does.
  An insert chain's `add` throws once its bus graph is disposed, where it used to accept an effect that was never routed and leave `settled()` waiting forever.
  `createDelayEffect` throws on an opening `time` outside `0..maxTime`, as `setTime` does, instead of letting the node clamp it.
  A pattern player whose `onStep` throws keeps booking steps; before, it went silent while `playing()` still said true.
- 1e0adbb: Fix lookups, hue interpolation and bus ramps in quantity, paint and audio.
  
  - A unit, display kind or spoken unit named for an `Object.prototype` member (`toString`, `constructor`) reads as unknown: `unitScale` throws, the display falls back to `decimal`, and the unit is spoken by its name, instead of picking up the inherited function.
  - `snapToStep` and spin keys keep every decimal of a step written in e-notation: a step of `1.5e-7` now snaps to multiples of it rather than of `1e-7`.
  - `lerpHueDeg` keeps the sign of a half turn, as CSS's hue fixup and `lerpOklch` do: 180° to 0° under `shorter` now passes 90°, not 270°. This changes theme ramps between exactly opposite hues.
  - `parseColor('constructor')` and the other `Object.prototype` names throw as unrecognized colors, and `cssColorNotation` answers `null` for such a space instead of throwing a `TypeError`.
  - `paintKey` folds a solid's `opacity` into its color's alpha, so `rgba(255, 0, 0, 0.5)` and `#f00` at opacity 0.5 share a key, as they draw the same.
  - Changing one bus's gain, mute or solo no longer cuts another bus's gain ramp short: only faders whose value changed are written.

## 1.17.3

No changes in this release.

## 1.17.2

### Patch Changes

- 46ab1ff: `play`, `playNote`, `playNoise` and `schedule` throw a `RangeError` on a `when` that is not finite, and
  so does `stream` given one by an untyped caller, before it stops the element's earlier stream. A `NaN` or `Infinity` time never came due, so the booking sat in the scheduler's queue for
  the engine's life, and a voice held its output chain and reported `isPlaying()` without ever sounding.
- 6242fbb: `createPatternPlayer`, its `setEvents`, and `patternVoicePeaks` throw a `RangeError` on a `length` or
  `stepsPerBeat` that is not a whole number of 1 or more, and `patternVoicePeaks` on a tempo the player
  refuses. A length of 0 or `NaN` used to play nothing while `onStep` reported `NaN`, and
  `patternVoicePeaks` with a length of 0 never returned.

## 1.17.1

No changes in this release.

## 1.17.0

### Patch Changes

- 2772d2a: Disposing an engine, or a `createBusGraph`, left every bus insert wired and never called its `dispose`, so a delay insert's feedback loop outlived an engine running on a context you own. The same effect added to `engine.graph()` was already torn down. Every insert now leaves at once and has its `dispose` called, and each bus's input is left wired straight to its fader.

## 1.16.2

No changes in this release.

## 1.16.1

No changes in this release.

## 1.16.0

No changes in this release.

## 1.15.2

### Patch Changes

- be83637: `spatialize`, the engine's `setListener` and voice positions now work in a 3D scene. A position takes an optional `z`, read as 0 when absent, and gain falls with the full 3D distance. A new `right` option gives the listener's right as a direction (default `{ x: 1, y: 0, z: 0 }`), and pan is the source's offset along it over `panWidth`. 2D callers get exactly the same numbers as before. The position type is now `SpatialPoint`; `Vec2` stays as a deprecated alias of it.

## 1.15.1

No changes in this release.

## 1.15.0

No changes in this release.

## 1.14.2

No changes in this release.

## 1.14.1

No changes in this release.

## 1.14.0

No changes in this release.

## 1.13.0

No changes in this release.

## 1.13.0-rc.0

No changes in this release.

## 1.12.0

### Patch Changes

- 6f601f7: The patchable graph's sources keep their place and their tuning in cases that used to slip. A file source resumes from the right point after a start dated in the future or the past, a `rate` write made before a future start, and a ramped `rate`, which now counts by its ramp rather than as a jump. A `rate`, `frequency` or `detune` write after `stop(later)` retunes the node still sounding. A non-looping file that plays to its end can be started again by the graph without a full stop first: `GraphNodeDef.start` takes an optional `ended` callback a source calls when it stops on its own. A `replace` made during `stop()`'s fade stops the outgoing source with the rest, and a fader's second `close` keeps its `done`.

## 1.11.1

### Patch Changes

- ca1f524: Add a patchable audio graph: `engine.graph(bus)` returns nodes that can be added, removed, replaced, connected and re-parameterized while it plays, every edit crossfaded. New source nodes play a looping file, an oscillator or noise; gain, pan, mix, filter, delay, reverb and compressor nodes process. `impulseResponse(ctx, seconds)` generates a decaying-noise impulse, which a reverb node uses when it is given `seconds` rather than an `impulse`. `tap(id)` puts an analyser on any node. `createAnalyserTap` now accepts any `BaseAudioContext`.

## 1.11.0

### Patch Changes

- 40a817d: A `synthVoices: 'worklet'` voice that the audio thread has started while a main-thread stall kept the scheduler from reaching it now releases on `release()` and fades on `stop(fadeMs)`, where it used to be cut at once. It reports `onDone` when it ends, not `onDrop('stopped')`, because it sounded. `stopKey` treats such a voice the same way.
- 082f0a8: `createAudioEngine` takes `synthVoices: 'worklet'`, which renders `playNote` and `playNoise` voices in an `AudioWorkletProcessor` from events posted when they are played, rather than building nodes when the scheduler fires. A voice played ahead of a main-thread stall then starts on time. Its handle, bus pool, stealing, pan and position behave as a node voice's do. The processor loads from a `blob:` URL, so a CSP has to allow `script-src blob:`; `unlock()` waits for it to load, and until it has, or where it cannot, synth voices play on nodes. The default, `'nodes'`, is unchanged, and an engine that never asks for the worklet does not load its source. `onLate` no longer reports a worklet voice, which was not late, and `Scheduler.schedule` takes `{ reportLate: false }` for any callback like it.

## 1.10.1

### Patch Changes

- 437820c: Synth voices as samples, with no `AudioContext`. `renderNote` and `renderNoise` return a whole `playNote` or `playNoise` voice as a `Float32Array`, through its release, to put in an `AudioBuffer` and `register`. `createNoteKernel` and `createNoiseKernel` render the same voice a block at a time, with `release()` and `retune()`, for use inside an `AudioWorkletProcessor`. They cover every wave, inharmonic partials, glide, the envelope, and the voice filter with its cutoff envelope; a square, sawtooth, or triangle is band-limited, and a harmonic past Nyquist is left out. `biquadCoefficients` and `biquadResponseDb` are the filter math under them: a `BiquadFilterNode`'s coefficients by the Web Audio formulas, and what they pass at a frequency. Additive.

## 1.10.0

### Patch Changes

- 6ceb6b2: Adds API, on an agent's judgment: `onLate(lateMs, when)` on `createAudioEngine` and `createScheduler`. It is called for each voice or scheduled callback that came due after its time because the main thread stalled for longer than the lookahead, with how late it was, in ms on the audio clock. An event booked inside the lookahead, or for a time already past, is not reported: no pass was meant to catch it.
- c461587: Adds API: generative scoring from a mood, designed on an agent's judgment and checked only against a fake audio context. Nobody has listened to it yet.
  
  - `createScore(engine, { mood, tonic?, bus?, gain?, seed?, onBar? })` plays music written a bar at a time from a `ScoreMood`: `valence` (-1 to 1), `tension` and `urgency` (0 to 1). `setMood` lands on the next bar line, tempo included. `state()` and `onBar` report the cue in force, each cue's share of the mood, and every parameter the bar was written from, so a consumer can show what is being applied.
  - `scoreParams(mood)` resolves a mood to `ScoreParams`. Each parameter follows one axis: valence sets the mode, register and spread; tension the harmony and layer count; urgency the tempo, pulse density, articulation, harmonic rhythm and attack.
  - `scoreCues` lists the four named devices (`dread`, `investigation`, `wonder`, `urgency`) with the mood that produces each and a sentence on what it does; `readScoreCue(mood)` names the nearest and weighs the rest.
  - `scoreChord` and `scoreBar` write a chord as MIDI notes and a bar as pattern events, for a `createPatternPlayer` of `SCORE_BAR_STEPS` steps. `scoreModes` holds the scales.
- fe70fd8: Fixes: a pattern event on a fractional `step` never played, because the player looked events up by whole step. It is booked with the step it sits in and sounds that fraction of a step later, so `{ step: 2.25 }` is a hit that drags a quarter of a step, and the default pattern length counts it by the step it sits in.
  
  Adds API, on an agent's judgment:
  
  - `PatternPlayerOptions.detune` and `PatternPlayer.setDetune`: cents added to every event's own `detune`, as a number or a function of the event's step (`PatternDetune`), for a loop that drifts in pitch. A new value takes effect from the next step not yet booked.
  - `patternVoicePeaks(events, opts)`: the most voices a pattern holds at once on each bus, to set against `voiceLimit`. It counts a note through its gate and release, a voice from one lookahead before it sounds (when the engine takes its slot), and a loop's tail against the start of the next pass.
  - `patternLength(events, stepsPerBeat?)`: the length a player gives a pattern that names none.
- ebc8afa: Fixes: a pattern player driven from its own `onStep` ran two sequences at once. `setTempo` called there booked a next step, and the step that was firing then booked another, so every later step played twice, once at each tempo. `stop` called there left one booking behind, which a later `start` picked up as a second sequence. A tempo set from inside `onStep` now starts with the step after the one reported, which keeps the length its events were gated by, and a step stopped from inside `onStep` books nothing.

## 1.9.4

### Patch Changes

- b21f2fd: A voice whose node threw as it started, such as `engine.play(sound, { when: -1 })` or `engine.stream(el)` on an element another engine already routed, kept its pool slot and its place on the bus for the life of the engine: `activeVoices()` counted it and `handle.isPlaying()` stayed `true`. The voice is now torn down before the error is reported.
- 0025718: An insert effect added and then removed while another slot's crossfade was still running, as `inserts.add(a); inserts.add(b); inserts.clear()` does in one task, never had its `dispose()` called. It is now disposed on removal. `inserts.settled()` also resolves when the engine is disposed mid-crossfade instead of staying pending.
- 9ac30e3: `onDone` is now documented as what it is: a voice's source ended. A voice that never played reports through a new `onDrop(reason)` option on `play`, `playNote`, `playNoise`, and `stream`, raised when the context is locked, the engine is disposed, the voice is stopped before it comes due, its sound is not loaded, its node fails to start, or it came due during a suspension. `VoiceDropReason` is exported.
- 6c98963: A voice played with `position` kept its full level through `handle.stop(fadeMs)` and then cut off with a click whenever `engine.setListener` or `handle.setPosition` ran during the fade, as it does every frame in a game that follows a camera. The fade now survives those calls, and so does a `handle.setGain(value, rampMs)` ramp, which carries on to the same end time at the new distance's level. `setGain` during a fade-out no longer cancels the fade either.
- 1ffc451: `createAudioEngine`'s automatic unlock listened once for `pointerdown`, `keydown`, and `touchstart`. On a touch screen a tap grants audio at `pointerup`, `touchend`, and `click`, so the first tap used up the listeners without starting the context and every later `play()` was dropped. The engine now listens for `pointerdown`, `pointerup`, `touchend`, `click`, and `keydown`, and keeps listening until the context is running.
- c289df7: Every public export now carries a JSDoc block: the ones that had none are documented, among them audio's effect and envelope types, diagram's `DiagramData` family, and `SelectContext`. No behavior changes.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.1

No changes in this release.

## 1.8.0

### Patch Changes

- 17bc769: `createAudioEngine` takes a `random` option, the uniform source that picks where in its loop a noise voice starts (default `Math.random`). `renderEngine` from `@weasel-js/audio/testing/renderEngine` passes engine options through, so an offline render of noise voices can be made repeatable.

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

### Patch Changes

- 7987ce7: Insert effects and streaming sources, both additive.
  
  Every bus has an ordered insert chain, `engine.bus(name).inserts`, between where its voices connect and its fader. `inserts.add(effect, { index, bypassed })` returns a slot with `bypass(on)`, `moveTo(index)`, `remove()` and `index()`; `slots()`, `clear()` and `settled()` cover the chain. Every edit is click-free: a bypass crossfades the slot's wet and dry, and an add, remove or move crossfades the old route into the new one, one splice at a time (`insertFadeMs`, default 15). An effect is anything with `input` and `output` nodes, so a consumer's own node pair works as well as the built-ins: `createFilterEffect` (biquad), `createReverbEffect` (convolution from an impulse buffer, with a wet/dry mix), `createDelayEffect` (feedback delay with a mix) and `createCompressorEffect` (with makeup gain).
  
  `engine.stream(elementOrUrl, opts)` plays long audio through a `MediaElementAudioSourceNode` instead of decoding it whole. It returns an ordinary `VoiceHandle` on a bus — `stop(fadeMs)`, `cancelKey`, gain, pan, position and `rate` all apply — but it takes no `when` (a media element's start is not sample-accurate) and no `detune`.
  
  `createBusGraph` gains `input(name)`, the node voices now connect to, and `dispose()`. `node(name)` is still the bus fader, now after the inserts.
- f8c3aa2: Noise and inharmonic synth voices, all additive. `engine.playNoise({ noise: 'white' | 'pink' | 'brown', duration, envelope, filter, ...playOptions })` plays noise looped from a seeded buffer made once per color per context, under the same ADSR envelope as `playNote`, and returns an ordinary `VoiceHandle` sharing the bus's voice pool, stealing and `cancelKey`. `playNote`'s `wave` also takes `{ partials: [{ ratio, gain, decay }] }`: sine oscillators at any ratio of the pitch, each with its own level and exponential decay, for bells, bars and struck metal. `partialPresets` holds `bell`, `marimba` and `metal`.
  
  Both voices take a `filter`: a biquad ahead of the envelope, with `type`, `frequency`, `Q`, `gain`, and an optional cutoff `envelope` whose level moves the cutoff by `amount` Hz. Pattern players accept noise events (`{ step, noise, length, … }`). Also exported: `noiseSamples`, and the types `NoiseOptions`, `NoisePatch`, `NoiseColor`, `Inharmonic`, `SynthPartial`, `VoiceFilter` and `PatternNoise`.
- 81eadc7: Synth voices and a pattern player, both additive. `engine.playNote({ pitch, duration, wave, envelope, glide, ...playOptions })` plays an `OscillatorNode` under an ADSR envelope, with pitch as hertz, a note name or `{ midi }` and `wave` as a built-in shape or harmonic partial amplitudes (built into a cached `PeriodicWave`). It returns an ordinary `VoiceHandle` and shares the bus's voice pool, stealing and `cancelKey` with buffer voices. `VoiceHandle` gains `release()`: a note-off that runs the envelope's release from its current level, and is `stop()` for a buffer voice. `engine.schedule(when, fire, key?)` exposes the lookahead scheduler for booking callbacks against the audio clock.
  
  `createPatternPlayer(engine, { tempo, stepsPerBeat, events, length, loop, onStep })` is a step sequencer over notes and buffer hits, booking each step through `engine.schedule` so `setTempo` and `setEvents` land on the next step; a step that fires late skips ahead in phase rather than playing the missed steps at once. Also exported: `toFrequency`, `midiToFrequency`, `noteToMidi`, and the pure envelope helpers `resolveEnvelope`, `envelopeLevel` and `envelopePoints`.

## 1.7.0

No changes in this release.

## 1.6.1

No changes in this release.

## 1.6.0

## 1.5.2

## 1.5.1

## 1.5.0

### Patch Changes

- 8f1a07a: `engine.play()` no longer waits for the scheduler's next pass when the voice's
  `when` is already inside the lookahead window. The voice is booked at the end of
  the task that called `play()`, so `when: engine.now()`, or no `when` at all,
  starts on time instead of up to one pass interval (25 ms by default) late.
  
  Everything played in the same task is booked together, in `when` order, the way
  a pass books it, so which voice a full bus steals does not change. A voice
  stopped in that same task never starts. `createScheduler` does the same for any
  event scheduled inside its window while it is running.
  
  A `play()` made after the context resumes from a suspension, with a `when`
  already in the past, now plays at once. It used to be dropped as though it had
  come due while the context was suspended.
- 5bdb451: The audio engine's scheduler pass is now woken from a timer inside a dedicated
  Worker rather than a main-thread `setTimeout`. A hidden tab clamps main-thread
  timers to at least a second, which a 100 ms lookahead cannot cover, so sounds
  booked while the tab was away arrived late.
  
  `createTickTimer()` is the new wake source, exported beside `createScheduler` for
  anyone driving a scheduler without an engine. It keeps the scheduler's one-shot
  `setTimer`/`clearTimer` contract: each delay is booked in the worker, which posts
  the timer's id back when it elapses. A `MessageChannel` was not enough on its
  own, because it has no delay and could only busy-spin.
  
  The worker is built from an inline `blob:` script, not a separate file, because
  `new Worker(new URL(..., import.meta.url))` survives some consumer bundlers and
  not others (esbuild leaves the file behind). The cost is CSP: a page whose policy
  refuses `blob:` workers gets a fallback to `setTimeout`, as does any environment
  without `Worker`, such as SSR or a test runner. Injecting `setTimer`/`clearTimer`
  into `createAudioEngine` still replaces the default entirely.
- f8ed44d: The audio engine now reuses each voice's `GainNode` and `StereoPannerNode`
  instead of building a new pair on every `play()`. Only the
  `AudioBufferSourceNode` is still created per play, because a source can only be
  started once.
  
  In headless Chromium this took the engine from 37.17 to 26.14 µs per `play()`
  with 32 voices and 8 plays a frame, and from 30.58 to 18.71 µs at 32 plays a
  frame. `tests/perf/audio-voice-chain.mjs` reproduces these numbers: run it with
  `--base <ref>` to compare two revisions. How long the audio thread takes to
  render is unchanged.
  
  A pair that isn't in use is disconnected from its bus. Left connected, 96 idle
  pairs took the audio thread 166 ms to render 20 s of silence, where the same
  graph without them took 20 ms. The engine keeps at most `voiceLimit` idle pairs
  per bus, and creates new ones beyond that.
  
  A handle whose voice has ended no longer changes anything. Calling `setGain`,
  `setPan`, `setPosition` or `stop(fadeMs)` on it used to write to that voice's
  own disconnected nodes, which had no audible effect. Those nodes can now belong
  to another voice, so the calls are ignored instead.

## 1.4.4

## 1.4.3

## 1.4.2

## 1.4.1

## 1.4.0

## 1.3.0

## 1.2.0

## 1.1.0

### Patch Changes

- 0763205: `AnalyserTap.bands(n, out?)` takes a scratch array and returns the narrowed type

  `bands` is meant for a per-frame render loop but allocated a new `Float32Array`
  on every call. It now accepts an `out` array to fill, like `frequencies` and
  `waveform` do. `out` must be exactly `n` long — a short one would return fewer
  bands than asked for with nothing in the result to say so — and mismatches
  throw.

  The return type is `Float32Array<ArrayBuffer>`, matching the byte readers.
  Assigning the result into a binding typed from `new Float32Array(n)` no longer
  fails to typecheck.

- 83ba8b0: Expose the engine's `AudioContext` as `engine.context`

  `register(buffer)` takes an `AudioBuffer`, and the only way to make one is
  `ctx.createBuffer(...)`. An engine that created its own context — the default —
  never handed it out, so a consumer synthesizing or recording audio had to
  construct the context themselves and pass it as `createAudioEngine({ context })`,
  which also made them responsible for closing it.

  The context is exposed rather than wrapped in a `createBuffer` passthrough:
  procedural audio, analysis and a consumer's own node graph all need the real
  thing, and one wrapper would be the first of several.

  `dispose()` is unchanged — it closes a context the engine created and leaves an
  injected one open — so a reference held past `dispose()` may be a closed
  context. `engine.context.state` says which.

- 90c9d5b: New package: a Web Audio engine for 2D scenes, with no weasel dependencies.

  Loading and decoding with a url cache, voices with handles and `cancelKey`,
  buses with gain/mute/solo, 2D spatialization, and analyser taps including
  `bands(n)` for audio-reactive rendering. This is all new API surface.

  Playback is lookahead-scheduled on the engine's own one-shot timer rather than
  triggered from an animation frame, because `AudioContext.currentTime` is
  hardware-driven, cannot be paused, and `requestAnimationFrame` stops when
  nothing is animating. A hidden tab clamps that timer to a second or more, which
  a 100 ms lookahead cannot cover; the engine drops what came due meanwhile
  instead of firing the backlog on return.

- 0763205: `BusHandle` reads back: `gain()`, `muted()`, `soloed()` and `audible()`

  The handle was write-only, so anything rendering a mixer strip kept a parallel
  copy of every bus's state and hoped it stayed in step with the graph. The
  getters read the live state, so a handle held across a `setGain` reports the new
  value.

  `audible()` is the effective answer — unmuted, and soloed if any bus is soloed —
  because a solo elsewhere silences a bus without muting it, and `muted()` and
  `soloed()` together cannot tell you that. It shares the rule with the graph's
  own recomputation rather than restating it.

- e241f0e: Add `engine.register(buffer)` for playing an `AudioBuffer` the consumer already
  holds — a procedural synth, an `OfflineAudioContext` render, a recording. `load`
  and `decode` both assume encoded bytes; neither covers audio you generated.

  Build the buffer from `engine.context`, which the engine now exposes.
