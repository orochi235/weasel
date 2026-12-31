---
packages: [audio]
---

# 8.10 Sound

`@weasel-js/audio` is a Web Audio engine for 2D and 3D scenes. An **engine** owns one `AudioContext` and plays
**voices**, each a single playing of a sound, through named mix **buses**, each bus with its own voice limit, insert
effects, and fader. Every start is booked ahead on the audio clock by a **lookahead scheduler** rather than
triggered on a frame. Beside buffer voices it plays synthesized notes and noise, places voices in space against a
listener, sequences patterns, writes music from a mood, and hosts a node graph that can be edited while it plays.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/audio` | Everything on this page. | A browser with Web Audio. No React. |

There are no subpaths. The package has no weasel dependencies: positions are plain `{ x, y, z? }`, and the one
helper it takes from `@weasel-js/registry` (a devDependency) is inlined into its build. It uses neither blits nor
`@weasel-js/clock`. Its manifest's `weasel.tier` is `other`, and it declares `needs: ["webaudio"]`.

The audio clock is `AudioContext.currentTime`, run by the audio hardware. It cannot be paused or rescaled, so a
weasel clock ([§8.1](01-clocks.md)) or the animator ([§8.2](02-the-animator.md)) pausing does not pause sound;
code that wants both to agree books sound from the clock's events. Timeline events that might start a sound are
[§8.4](04-timelines-and-clips.md); the frame loop, which sound never rides, is
[§4.4](../04-drawing/04-the-paint-loop.md); geometry in 2D and 3D is
[§2.1](../02-foundations/01-geometry.md). `diagram/effect-audio` draws effect charts over this engine
([§10.3](../10-other-spaces/03-diagrams.md)).

Every time on this page is in milliseconds, and every engine time is `engine.now()`, which is
`context.currentTime * 1000`, except where a field says context seconds.

## The engine

`createAudioEngine(opts?: AudioEngineOptions): AudioEngine`. It checks every option before it makes anything, so a
bad option leaks no worker and no context.

### `AudioEngineOptions`

| Field | Default | Meaning |
|---|---|---|
| `context` | a new `AudioContext` | A context the caller owns. The engine never closes one it was given. |
| `buses` | `['sfx', 'music', 'ui']` | Bus names in order. The first is the default bus. At least one, no name twice, or it throws. |
| `voiceLimit` | `32` | Most voices sounding at once **per bus** before stealing. A whole number, 1 or more. |
| `steal` | `'oldest'` | `StealPolicy`: `'oldest'` or `'quietest'`. |
| `lookahead` | `100` | Scheduling window, ms. Finite, 0 or more, and longer than `tickInterval`. |
| `tickInterval` | `25` | Time between scheduler passes, ms. Above 0, at most 2^31 − 1, and shorter than `lookahead`. |
| `setTimer`, `clearTimer` | `createTickTimer()` | The one-shot timer that wakes each pass. Given together, they replace the worker timer; one without the other throws a `TypeError`. |
| `onLate` | none | `(lateMs, when) => void`: a voice or `schedule` callback came due `lateMs` after `when`. See "Late passes". |
| `insertFadeMs` | `15` | Crossfade for every insert edit and bypass, and every graph edit, ms. Finite, 0 or more. |
| `synthVoices` | `'nodes'` | Where `playNote` and `playNoise` make samples: `'nodes'` or `'worklet'`. See "Synth voices". |
| `random` | `Math.random` | Uniform in [0, 1), for where in its loop a noise voice starts. |
| `fetchFn` | `fetch` | What `load` fetches with, called as `fetchFn(url, { signal })`. |

A timing option out of range throws a `RangeError`, as does a `synthVoices` other than the two names.

### `AudioEngine`

| Member | Meaning |
|---|---|
| `context` | The engine's `AudioContext`. Valid after `dispose`, which closes it only if the engine made it; read `state()`. |
| `state()` | The context's `AudioContextState`. |
| `unlock()` | Resumes the context, then waits for the voice worklet when `synthVoices` is `'worklet'`. Call it from a user gesture. |
| `now()` | Engine time, ms. |
| `load(url)`, `loadAll(urls)`, `decode(bytes)` | Fetch and decode, or decode bytes, into a `SoundHandle`. `loadAll` maps each key of `urls` to a handle. |
| `register(buffer)` | A handle for an `AudioBuffer` already held: a synth render, an offline render, a recording. Synchronous. |
| `free(sound)` | Lets go of a sound's buffer. |
| `play(sound, opts?)` | A buffer voice. Returns a `VoiceHandle`. |
| `playNote(note)`, `playNoise(noise)` | A synth voice. See "Synth voices". |
| `stream(media, opts?)` | A voice from an `HTMLMediaElement` or a URL. See "Streaming". |
| `schedule(when, fire, key?)` | Books `fire(when)` on the scheduler, for a callback that plays something at its own `when`. A no-op once disposed. |
| `cancelKey(key)` | Stops every voice played with that `cancelKey` and drops every callback scheduled under it. |
| `stopAll()` | Stops every voice. |
| `bus(name)`, `busNames()` | A `BusHandle`; the names in order. An unknown name throws. |
| `activeVoices(bus?)` | Voices sounding on one bus or all. A voice booked for a later `when` counts from its start. |
| `analyser(bus?, opts?)` | An `AnalyserTap` on a bus's fader, or on the master when `bus` is omitted. |
| `graph(bus?)` | An `AudioGraph` feeding a bus's input, the first bus by default. |
| `setListener(p, opts?)` | Moves the listener and re-places every positioned voice. `opts`, when given, replaces the `SpatialOptions`. |
| `disposed()`, `dispose()` | Whether `dispose` has run; stops every voice, the scheduler, the timer worker, every tap and graph, and frees every sound. Idempotent. |

Once disposed, `load`, `loadAll`, and `decode` reject, and `register`, `analyser`, and `graph` throw.

### Starting audio

Browsers create an `AudioContext` suspended until a user gesture, the browser's user activation (not a weasel
gesture, which is a form of pointer input). While the context is not running the engine listens on `window` for
`pointerdown`, `pointerup`, `touchend`, `click`, and `keydown`, calls `unlock()` on each, and stops listening once
the context runs. It listens again whenever the context leaves `running`, as when a browser suspends it for a tab
that went away.

A voice played while the context is not running is **dropped**, not queued: `onDrop('locked')`, and one console
warning per engine, given again after each later suspension.

### Sounds

A `SoundHandle` is `{ readonly id: string }`, opaque. A handle names a buffer in the engine that made it; another
engine's handle drops as `'unready'` with a console warning.

- **`load`** returns the existing handle for a URL already loaded, and shares one fetch between concurrent loads
  of it. A failed load, including a response that is not `ok`, rejects and is not cached.
- **`loadAll`** returns a record with no prototype, so a misspelled key reads `undefined`.
- **`free`** lets go of the buffer. A voice already playing it plays on; one that comes due later drops as
  `'unready'`, and a later `load` of its URL fetches again.
- **`dispose`** clears the cache; a `load` or `decode` still pending then rejects at once, and its fetch is aborted through the `signal` `load` passes to `fetchFn`.

`createSoundCache(ctx, fetchFn?): SoundCache` is the cache on its own, with the same methods plus
`buffer(handle)`, which returns the `AudioBuffer` or `null`, and `clear()`.

## Voices

### `PlayOptions`

| Field | Default | Meaning |
|---|---|---|
| `bus` | the first bus | An unknown bus throws. |
| `gain` | `1` | Level, multiplied by any distance gain. |
| `rate` | `1` | Playback rate, positive and finite. |
| `detune` | `0` | Cents. |
| `loop` | `false` | Buffer voices only. |
| `pan` | `0` | Stereo pan, -1 to 1. Ignored when `position` is given. |
| `position` | none | A `SpatialPoint`, placed against the listener. See "Space". |
| `when` | now | Engine time to start. Finite, or it throws. |
| `cancelKey` | none | Groups voices for `engine.cancelKey`. |
| `onDone` | none | The source ended: it played out, or was stopped, faded, released, or stolen after it started. |
| `onDrop` | none | `(reason: VoiceDropReason) => void`: it never began sounding, so `onDone` will not be called. Always called after `play()` returns. |

Every voice kind takes these, less what its own options remove. A value no `AudioParam` could take (not a finite
float32) throws a `RangeError` at the call.

### `VoiceHandle`

Safe to keep past the voice's end: every setter is then a no-op and `isPlaying()` is `false`. A handle for a voice
dropped at the call refuses the same values a live one does.

| Member | Meaning |
|---|---|
| `id` | A number, unique within the engine. |
| `stop(fadeMs?)` | Stops it, or ramps it to silence over `fadeMs` and then stops it. A voice not yet heard is dropped as `'stopped'`, with no fade. |
| `release()` | Note-off: a synth voice runs its envelope's release from the level it has reached. A buffer voice stops. Before it starts, it is canceled. |
| `setGain(value, rampMs?)` | Level, stepped or ramped. Ignored while a `stop` fade runs. |
| `setRate(value)`, `setDetune(cents)` | Retune; applies to a voice booked for a later `when` too. |
| `setPan(value)` | Pans explicitly and stops tracking a `position`, dropping its distance gain. |
| `setPosition(p)` | Places it against the listener. |
| `isPlaying()` | Booked or sounding, and not yet torn down. |

### Dropped voices

| `VoiceDropReason` | The voice never played because |
|---|---|
| `'locked'` | The context was not running at the call. |
| `'disposed'` | The engine was disposed, before the play or while it waited. |
| `'stopped'` | It was stopped, released, or canceled by key before it came due. |
| `'unready'` | Its sound was not loaded in this engine when it came due. |
| `'failed'` | Its node threw as it started; the error is rethrown from the scheduler pass and logged. |
| `'stale'` | It came due while the context was suspended. |

### Voice limits and stealing

A voice takes its bus's slot when it starts, not when it is booked, so a bar booked ahead holds no slot while
silent. A bus at its `voiceLimit` steals: `'oldest'` evicts the earliest started, `'quietest'` the lowest current
gain (level times distance gain, 0 while fading or releasing). Ties take turns. A sounding victim of a voice that
starts later is stopped at that voice's start, so the two meet without a gap.

`createVoicePool(opts: VoicePoolOptions): VoicePool` is that accounting alone, owning no nodes. `opts` is
`{ limit, steal? }`; it throws a `RangeError` on a limit that is not a whole number of at least 1.

| `VoicePool` member | Meaning |
|---|---|
| `acquire(record)` | A slot for a `VoiceRecord` (`{ startedAt, gain }`), stealing when full. Returns a `VoiceAcquisition`: `slot`, `token`, and `stolen`, the evicted voice's token or `null`. The caller stops the victim's nodes. |
| `tryAcquire(record)` | The same, or `null` when full. |
| `release(slot, token)`, `setGain(slot, token, gain)` | Ignore a stale token, since a stolen slot is reissued at once. |
| `active()` | Slots in use. |

## Buses

Each bus is an input, its insert chain, then its fader, into a master gain, into the destination. A voice connects
at the input, so mute, solo, and gain act on the processed signal.

| `BusHandle` member | Meaning |
|---|---|
| `setGain(value, rampMs?)` | The bus's own gain, stepped or ramped. Throws a `RangeError` on a value or ramp that is not finite. |
| `mute(on)`, `solo(on)` | Flags. The fader's value is computed from gain, mute, and every bus's solo together, so unmuting restores the right level. |
| `gain()`, `muted()`, `soloed()` | Each as last set, not what a mute or solo imposes. |
| `audible()` | Unmuted, and soloed if any bus is. |
| `inserts` | The bus's `InsertChain`. See "Insert effects". |

`createBusGraph(ctx, names, opts?: BusGraphOptions): BusGraph` builds that graph alone. `BusGraph` has `master`,
`input(name)`, `node(name)` (the fader), `bus(name)`, `names()`, and `dispose()`, which takes every insert out at
once. `BusGraphOptions` is `InsertChainOptions`.

## Lookahead scheduling

A frame is the wrong trigger for sound. Frames jitter, which is audible, and stop when nothing animates. So every
start is booked on the audio clock: a pass runs every `tickInterval` ms and fires everything due within the next
`lookahead` ms, in time order, handing each callback its own `when`, which it passes to `source.start()`. A play
whose `when` already falls inside the window does not wait for the next pass: it fires at the end of the task that
called it, sorted with everything else booked in that task.

**The worker timer.** A hidden tab clamps main-thread `setTimeout` to at least a second, longer than any useful
lookahead. So the engine wakes each pass from `createTickTimer()`, whose delays run inside a dedicated Worker built
from a `blob:` URL. Where no worker can be made (no `Worker` global, a constructor that throws, or a worker that
fails to load, which is how a CSP without `worker-src blob:` arrives), it falls back to a main-thread timer and
re-arms what it held, and a hidden tab books late again.

**Late passes.** The pass itself runs on the main thread, so a stall longer than the lookahead starts what came due
late. `onLate(lateMs, when)` reports each one: only for an event booked further ahead than the lookahead, never for
one booked inside it or in the past. A voice booked on the worklet starts on time and is not reported. If it
fires, raise `lookahead`, or move synth voices to the worklet.

**Suspension.** A suspended context's clock stops. On resume, a voice that was booked and came due before the
resume is dropped as `'stale'` rather than played in one burst; a voice played since the resume, or booked on the
worklet, is not. A
`schedule` callback that came due meanwhile fires late with its original `when`, so compare it with `now()`.

A callback that throws is logged with `console.error`, and the pass carries on.

### The scheduler on its own

`createScheduler(opts: SchedulerOptions): Scheduler`. `SchedulerOptions` is `now`, `setTimer`, `clearTimer`
(one-shot: the pass re-arms it), `lookahead` (default 100), `interval` (default 25), and `onLate`, checked as the
engine's are.

| `Scheduler` member | Meaning |
|---|---|
| `start()`, `stop()` | Run and halt the timer. The queue survives a stop. |
| `schedule(when, fire, key?, opts?)` | Books `fire(when)`; `opts.reportLate: false` keeps it from `onLate`. Throws a `RangeError` on a `when` that is not finite. Returns a cancel for this event alone. |
| `cancelKey(key)` | Drops queued events with the key, and those of the batch being fired that have not run yet, so a callback can cancel a sibling due with it. |
| `clear()` | Drops every queued event, so a stop and start does not fire a backlog. |
| `pending()` | Events queued. |

`createTickTimer(): TickTimer` returns `setTimer`, `clearTimer`, and `dispose`, which ends the worker. `Timers` is
the `{ setTimer, clearTimer }` pair.

## Synth voices

`playNote(note: NoteOptions)` plays oscillators, and `playNoise(noise: NoiseOptions)` a looped noise buffer, each
through an optional filter and an ADSR envelope. Each is a voice like a buffer voice: the same handle, bus pool,
stealing, and `cancelKey`. A bad pitch, wave, partial, glide, envelope, filter, or duration throws at the call, not
when the voice comes due.

| Field | Default | Meaning |
|---|---|---|
| `pitch` | required | Notes only. A `Pitch`: hertz, a name (`'C#4'`, `'Bb2'`), or `{ midi }`. |
| `wave` | `'sine'` | Notes only. A `Waveform`; see below. |
| `noise` | required | Noise only. `NoiseColor`: `'white'`, `'pink'` (−3 dB an octave), or `'brown'` (−6). Every color has the same RMS. |
| `duration` | held | Gate in ms: how long it sounds before its release begins. Omitted, it holds until `release()`. |
| `envelope` | see `Envelope` | The amplitude envelope. |
| `glide` | none | Notes only. `{ to: Pitch, ms?, curve? }`: `ms` defaults to `duration`, or 100 for a held note; `curve` is `'exponential'` (even in pitch, the default) or `'linear'` (even in hertz). |
| `filter` | none | A `VoiceFilter` ahead of the envelope. |

Notes take every `PlayOptions` field except `rate` and `loop`; noise takes every one except `loop`, and its `rate`
and `detune` retune the noise loop, which shifts a pink or brown color, leaving the filter where it is.
`SynthPatch` (`wave`, `envelope`, `glide`, `filter`) and `NoisePatch` (`noise`, `envelope`, `filter`) are the
timbre alone, to spread into several calls.

**`Waveform`** is one of `'sine' | 'square' | 'sawtooth' | 'triangle'`; an array of harmonic amplitudes, the
fundamental first, normalized so only their ratios count; or `Inharmonic`, `{ partials: SynthPartial[] }`, sines at
any ratio of the pitch. A `SynthPartial` is `{ ratio, gain?, decay? }`: `ratio` positive, `gain` default 1, and
`decay` a time constant in ms (the partial falls to 1/e every `decay` ms), held when omitted. Partial levels are
scaled to sum to 1. `PARTIAL_PRESETS` holds `bell`, `marimba`, and `metal`.

**`VoiceFilter`** is a biquad: `frequency` (Hz, required), `type` (default `'lowpass'`), `Q` (default 1), `gain`
(dB, shelves and peaking), and an `envelope` of its own that moves the cutoff to `frequency + amount × level`, with
`amount` in Hz (default 0, so the cutoff holds). It shares the note's gate.

### Envelopes and pitch

`Envelope` is `{ attack?, decay?, sustain?, release? }`: times in ms, defaults 5, 0, and 30, and `sustain` a level
0 to 1 of the peak, default 1.

| Function | What it does |
|---|---|
| `resolveEnvelope(env?)` | A `ResolvedEnvelope` with defaults filled, times clamped to 0 or more and `sustain` to 0..1. Throws a `RangeError` on a value that is not finite. |
| `envelopeLevel(e, t, gate?)` | The level `t` ms in. Past `gate`, the release runs from the level reached there. |
| `envelopePoints(e, gate?)` | `EnvelopePoint[]` (`{ at, value }`) joined by linear ramps. Without `gate` they end at the sustain; with it, at 0, `gate + release` ms in. Throws on a `gate` below 0 or not finite. |
| `toFrequency(pitch)` | Hertz. Throws on a name it cannot read or a result that is not positive and finite. |
| `noteToMidi(name)` | C4 is 60; any run of `#` or `b`. Throws on a name it cannot read. |
| `midiToFrequency(midi)` | Equal temperament, A4 = 69 = 440 Hz; a fraction is cents. |

`checkWave`, `checkFilterType`, and `checkNoiseColor` throw a `RangeError` on a value a voice could not play, for
code that checks a patch before it is used.

### On nodes or in a worklet

With `synthVoices: 'nodes'`, the default, a voice's oscillator, buffer, filter, and gain nodes are built when the
scheduler fires, so a main-thread stall past the lookahead starts it late. With `'worklet'`, a voice is posted at
the call to an `AudioWorkletProcessor`, one per bus, which renders it, so a voice played ahead of a stall starts on
time; handle, pool, stealing, pan, and position behave the same. The processor holds the bus's `voiceLimit` through
a stall, stealing by `steal` as each booked voice starts. It counts node voices but cannot stop one: where they fill
the bus, one voice sounds past the limit until the main thread runs again and stops a node voice. The processor loads from a `blob:` URL, which a
CSP must allow under `script-src`. Until it has loaded, on a context with no `audioWorklet`, and after a failed
load (one console warning), synth voices play on nodes. `unlock()` waits for the load.

### Kernels: voices as samples

The same voices as arithmetic, with no `AudioContext`. A kernel band-limits every harmonic wave one way: partials fade
out over the third of an octave below Nyquist, as an `OscillatorNode`'s do, and none past it is kept; pan, position,
and routing are not a kernel's.

| Function | What it does |
|---|---|
| `createNoteKernel(note: KernelNote, sampleRate)` | A `VoiceKernel` for a note. `KernelNote` is a note's `pitch`, `wave`, `envelope`, `glide`, `filter`, `duration`, `gain`, and `detune`. |
| `createNoiseKernel(noise: KernelNoise, sampleRate, random?)` | The same for noise; `KernelNoise` adds `noise` and `rate`, drops the note fields. |
| `renderNote(note, sampleRate)`, `renderNoise(noise, sampleRate, random?)` | The whole voice through its release, `duration + release` ms, as a `Float32Array`. Throws a `RangeError` without a `duration`. |
| `noiseSamples(color, length, sampleRate)` | A seeded noise loop, the same in every context at that rate, its end pulled onto its start. Brown's corner is set in Hz (about 23), so it needs the rate. |
| `biquadCoefficients(type, frequency, sampleRate, Q?, gain?, into?)` | A `BiquadFilterNode`'s `BiquadCoefficients` by the Web Audio formulas; `into` reuses an object. Throws on an unknown `type` or a NaN. |
| `biquadResponseDb(c, hz, sampleRate)` | Those coefficients' response at `hz`, dB. |

`VoiceKernel.render(out, from?, to?)` **adds** the next samples into `out[from..to)` and returns `false` once the
voice has ended. `release()` closes the gate at the next sample; `retune(rate, detune)` retunes. Each factory
throws a `RangeError` on a sample rate that is not positive and finite. To play a render, put it in an
`AudioBuffer` and `engine.register` it.

## Space

`spatialize(source, listener, opts?): { gain, pan }` is the whole spatial model: pure, with no Web Audio and no
state. A `SpatialPoint` is `{ x, y, z? }` in the scene's own units, `z` read as 0 when absent, so a 2D scene and a
3D one place sounds the same way. Gain falls with the full 3D distance; pan is the offset along the listener's
right, over `panWidth`, clamped to -1..1. The engine applies it to every voice with a `position` and again on each
`setListener`.

| `SpatialOptions` field | Default | Meaning |
|---|---|---|
| `refDistance` | `1` | Within it, gain is 1. The inverse model at 0 drops to 0 at any distance. |
| `maxDistance` | `10000` | Where linear rolloff stops falling, at gain 1 − `rolloffFactor`. Ignored by inverse. |
| `rolloff` | `'inverse'` | `'inverse'`: `ref / (ref + factor × (d − ref))`. `'linear'`: falls to `maxDistance`. |
| `rolloffFactor` | `1` | How sharply gain falls. Linear reads one above 1 as 1. |
| `panWidth` | `500` | Offset along `right` that pans fully. 0 or less, no pan. |
| `right` | `{ x: 1, y: 0, z: 0 }` | The listener's right; its length is ignored. |

`setListener` throws a `RangeError` on a point that is not finite, a negative distance option or `rolloffFactor`,
or an unknown `rolloff`.

## Patterns

`createPatternPlayer(engine, opts: PatternPlayerOptions): PatternPlayer` is a step sequencer. Each step is one
`engine.schedule` booking; when it fires it books that step's events at their exact times and then the next step.
Nothing is booked further ahead than the lookahead, so `setTempo` and `setEvents` reach the next step. A step that
fires more than a step late skips ahead to the next step still ahead of the clock, keeping phase, rather than
playing the missed ones at once.

A `PatternEvent` is a `PatternNote` (`playNote`'s options less `when` and `duration`), a `PatternNoise`
(`playNoise`'s, likewise), or a `PatternHit` (`play`'s less `when`, plus `sound`). Each has a `step`, which may be
fractional: `2.25` sounds a quarter step after step 2, for swing or a drag. A note or noise takes `length`, its gate
in steps, default 1. The three kinds exclude one another's fields, so a hit given a `length` (which it would ignore,
playing to its end) does not type-check; another kind's field given as `undefined` is allowed.

| `PatternPlayerOptions` field | Default | Meaning |
|---|---|---|
| `tempo` | required | Beats per minute, positive and finite. |
| `stepsPerBeat` | `4` | A whole number; at 4 a step is a sixteenth in 4/4. |
| `events` | `[]` | The pattern. |
| `length` | `patternLength(events, stepsPerBeat)` | Steps in a pass, a whole number. |
| `loop` | `true` | Repeat the pass. |
| `detune` | `0` | `PatternDetune`: cents added to every event's own, or `(step) => cents`, asked as each event is booked. |
| `beforeStep` | none | `(step, when, count)` before the step's events are booked, so events and a tempo set there apply to it. |
| `onStep` | none | `(step, when, count)` as each step is booked, up to a lookahead before it sounds. `count` counts steps since `start`, skipped ones included. |

| `PatternPlayer` member | Meaning |
|---|---|
| `start(when?)` | From step 0 at `when`, default now. A no-op while playing, or on a disposed engine or a closed context; throws on a `when` that is not finite. |
| `stop()` | Books nothing further and releases every voice it started. |
| `isPlaying()`, `tempo()` | State. A player on a disposed engine or a closed context is not playing; on a suspended one it still is. |
| `setTempo(bpm)` | From the next step not yet booked. Called from `onStep`, the reported step keeps its length. |
| `setDetune(detune)`, `setEvents(events, length?)` | From the next step not yet booked. A value that is not finite throws and keeps the old one. |

A step that fires late keeps phase. Up to a step late, it still plays: of its event times already past, only the
latest sounds, at once (a chord whole), the earlier ones are skipped, and those still ahead sound at their own times,
so a flam or swing does not collapse into one hit. More than a step late, the player resumes on the next step still
ahead and books it as any other, no further ahead than the lookahead, so an edit made before then reaches it.

One event that throws does not silence the rest of its step or the steps after it: every event is tried, the next
step is booked, and then the first error is rethrown from the pass.

`patternLength(events, stepsPerBeat = 4)` is through the last event, rounded up to a whole beat.
`patternVoicePeaks(events, opts: PatternVoicePeaksOptions): Partial<Record<string, number>>` is the most voices the
pattern holds at once on each bus, absent for a bus the pattern does not use, to set against `voiceLimit` before it plays; a note holds its voice through its gate and
release, and with `loop` the tail of a pass counts against the next. Its options are the player's `tempo`,
`stepsPerBeat`, `length`, and `loop`, plus `bus` (default `'sfx'`; pass the engine's first bus where it has other
names), `lookahead` (default 100), and `hitMs`, how long a buffer hit sounds (default one step).

## Generative scoring

`createScore(engine, opts: ScoreOptions): Score` writes music from a mood rather than choosing a clip. Each bar is
`scoreBar` of the mood's settings, played through a pattern player, and a new mood lands on the next bar line with
its tempo. A **mood** (`ScoreMood`) is `valence` (-1 dark to 1 bright), `tension` (0 to 1), and `urgency` (0 to 1).
A value out of range reads as its nearest end; a missing or NaN axis throws a `RangeError`.

`ScoreOptions` is `mood`, `onBar(state, when)`, called as each bar's first step is booked, and the
`ScoreBarOptions`: `tonic` (semitones above C, default 0), `bus` (default the engine's first; `createScore` throws on
one the engine does not have), `gain` (the most the notes starting on one step add up to, default 0.5; releases ringing
from earlier steps take the total to about 1.4 times that in one mood, and about 2 times across a mood change), and `seed` (the order an ostinato takes chord tones, default
rising).

| `Score` member | Meaning |
|---|---|
| `start(when?)`, `stop()`, `isPlaying()` | As a pattern player's, from bar 0. A start the player refuses leaves `state()` on the last bar booked. |
| `mood()`, `setMood(mood)` | The mood the next bar not yet booked takes; a copy is kept. A bar is settled once booked, up to a lookahead before it sounds, so a mood set inside that window lands on the bar after. Set in the task that started the score at now, it lands on bar 1; after a start at a later time, it reaches bar 0 until bar 0 is booked. |
| `state()` | The `ScoreState` of the bar most recently booked: `bar`, `cueBar` (bars since the cue changed), `mood`, `cue`, and `params`. |

**Cues.** `SCORE_CUES` lists the stock devices a mood can land on (`ScoreCue`: `name`, `mood`, and `device`, a
sentence on what it does to a listener): `dread`, `investigation`, `wonder`, and `urgency`.
`readScoreCue(mood): ScoreCueReading` names the nearest and gives each cue's share in `weights`, summing to 1, by
inverse squared distance. These devices work on a listener without asking, so a consumer shows the cue in force.

`resolveScoreMood(mood): ScoreSettings` maps each axis to its own settings:

| Setting | From | Values |
|---|---|---|
| `mode` | valence | A `ScoreMode`, brightest first: `lydian`, `ionian`, `dorian`, `aeolian`, `phrygian`. `SCORE_MODES` holds each one's semitones. |
| `register`, `spread` | valence | The tonic's MIDI note; octaves a triadic chord opens across, 1 to 3 (a quartal or cluster chord keeps its fixed stack). |
| `harmony`, `layers` | tension | `'triadic'`, `'quartal'`, or `'cluster'`; the most layers a pulsed score builds to. |
| `tempo`, `density` | urgency | 60 to 140 bpm; notes a beat, 0 (no pulse), 1, 2, or 4. |
| `articulation`, `harmonicRhythm`, `attack` | urgency | `'sustained'` or `'plucked'`; bars a chord lasts; attack ms of the ostinato and an unpulsed bar's chord (the bass and the built-up pad keep their own). |

`scoreChord(params, chord, tonic = 0)` is a chord's MIDI notes, root first. The mode gives the progression's roots
and a triad's tones; quartal (root, fifth, octave, and the fourth above) and cluster (root, minor second, tritone)
stack fixed intervals above the root, which can leave the mode. `scoreBar(params, bar, opts?, built?)`
is one bar as `PatternNote[]` for a player `SCORE_BAR_STEPS` (16) long; `built` counts the bars layers have built
over, default `bar`. The same arguments always write the same bar.

## Insert effects

Each bus has an ordered `InsertChain` between its input and its fader. An `InsertEffect` is anything with an `input`
and an `output` node and an optional `dispose()`; a single node is `{ input: n, output: n }`. An effect sits in one
slot of one chain, once.

| Member | Meaning |
|---|---|
| `InsertChain.add(effect, opts?)` | An `InsertSlot`. `opts` is `InsertAddOptions`: `index` (default the end, clamped) and `bypassed` (default `false`). Throws on an effect already in a slot, on a disposed chain, and a `RangeError` on a NaN index. |
| `InsertChain.slots()`, `clear()` | The chain as edited; remove every slot. |
| `InsertChain.settled()` | Resolves once the audio has caught up with every edit. |
| `InsertSlot.bypass(on)`, `bypassed()` | Route around the effect, or back through it. |
| `InsertSlot.moveTo(index)` | Clamped; a NaN throws a `RangeError`. |
| `InsertSlot.remove()`, `index()` | Take it out, then call its `dispose`; idempotent. `index()` is -1 once removed. |

**Edits never click.** A bypass crossfades the slot's wet and dry routes. `add`, `remove`, and `moveTo` build the
new route beside the old one and crossfade, one splice at a time, so `slots()` shows an edit at once while the
audio follows. A move is a splice out and a splice back in, so the moved effect drops out for one fade. The fade is
`insertFadeMs`. An effect still in a chain is disposed with the engine.

| Built-in | Options (defaults) | Exposes |
|---|---|---|
| `createFilterEffect(ctx, opts?)` | `type` (`'lowpass'`), `frequency` (350 Hz, the node's), `Q`, `gain` (dB). | `filter`. |
| `createReverbEffect(ctx, opts)` | `impulse` (required), `mix` (0.3), `normalize` (`true`). | `convolver`, `mix()`, `setMix(mix, rampMs?)`. |
| `createDelayEffect(ctx, opts?)` | `time` (250 ms, or `maxTime` if shorter), `feedback` (0.35, inside -1..1), `mix` (0.35), `maxTime` (larger of 1000 and `time`, below 180000). | `delay`, `setTime`, `feedback()`, `setFeedback`, `mix()`, `setMix`, `dispose`. |
| `createCompressorEffect(ctx, opts?)` | `threshold` (-100..0 dB), `knee` (0..40 dB), `ratio` (1..20), `attack`, `release` (0..1000 ms), `makeup` (linear, 1). | `compressor`, `makeup`. |

A mix outside 0..1, a feedback at or past ±1, a delay time outside 0..`maxTime`, a compressor setting outside its
range, or a reverb impulse with other than 1, 2 or 4 channels throws a `RangeError`. A delay
in its own feedback loop repeats no faster than one render quantum (128 frames). `WetDryMix` is the `mix` and
`setMix` pair.

`impulseResponse(ctx, seconds, opts?: ImpulseResponseOptions)` synthesizes a reverb impulse: seeded noise under an
exponential decay. Options are `decayDb` (60, at least -770), `channels` (2), and `seed` (1); `seconds` must be
positive and finite.

## The patchable graph

`engine.graph(bus?)` returns an `AudioGraph` of named nodes feeding the bus's input, editable while it plays.
`createAudioGraph(ctx, destination, opts?: AudioGraphOptions)` makes one on any node; `fadeMs` (default 15, finite,
0 or more) is the crossfade for every structural edit and the default ramp for `set`. The engine disposes its
graphs with itself.

| `AudioGraph` member | Meaning |
|---|---|
| `add(id, def)` | Throws on a live duplicate id or a def already in the graph. Added even when its start throws. |
| `remove(id)` | Fades the node's edges out, then the node. A no-op on an unknown id. |
| `replace(id, def)` | Crossfades to a new def, keeping connections and taps. Throws on an unknown id. |
| `connect(from, to)`, `disconnect(from, to)` | `to` is a `GraphTarget`: `{ node, port }` or `{ output: true }`. `connect` is idempotent and throws on an unknown id or port or a cycle; `disconnect` is a no-op when not connected. |
| `set(id, param, value, rampMs?)` | Ramps a param. Throws on an unknown id or param. |
| `apply(patches)`, `check(patches)` | `GraphPatch[]`, each kind named for a method. A structural error anywhere throws before anything changes; `check` throws it and changes nothing. A param write or start that throws is skipped, and the first error is rethrown after the rest. |
| `start()`, `stop()`, `isPlaying()` | Start every source, now and as added; `stop` fades the output out, then stops them. |
| `has(id)`, `ids()` | Lookup. |
| `tap(id, opts?)` | An `AnalyserTap` on a node's output; survives `replace`. |
| `settled()` | Resolves once no fade is in flight. |
| `dispose()` | Fades out if sounding, then tears everything down; every mutator throws from then on. |

A `GraphNodeDef` is `{ inputs, output, params, start?, stop?, dispose? }`: named input ports, the output, and
param writers `(value, rampMs)`. A source has no inputs and a `start(when, ended?)` and `stop(when)` in context
seconds, and must start again after a stop.

| Factory | Ports | Params |
|---|---|---|
| `createFileSourceNode(ctx, { buffer, loop? })` | none | `rate`, `level`. Loops by default; resumes where `stop` left it. |
| `createOscillatorNode(ctx, { wave?, frequency? })` | none | `frequency`, `detune`, `level`. `wave` is an `OscillatorWave` (default `'sine'`, no partials), `frequency` default 440. |
| `createNoiseNode(ctx, { color })` | none | `level`. |
| `createGainNode(ctx, { gain? })`, `createPanNode(ctx, { pan? })` | `in` | `gain`; `pan`. |
| `createMixNode(ctx, { inputs })` | one per name | One level per name. Throws on no inputs or a name twice. |
| `createFilterNode(ctx, opts?)` | `in` | `frequency`, `Q`, `gain`. |
| `createDelayNode(ctx, opts?)` | `in` | `time` (ms), `feedback`, `mix`. `maxTime` defaults to the larger of 2000 and `time`. |
| `createReverbNode(ctx, opts?)` | `in` | `mix`. `ReverbNodeOptions` takes an `impulse` or the `seconds` of a synthesized one (default 2). |
| `createCompressorNode(ctx, opts?)` | `in` | `threshold`, `knee`, `ratio`, `attack` (ms), `release` (ms), `makeup`, each in the effect's range. |
| `createInsertNode(effect, params)` | `in` | As given: any `InsertEffect` as a node. |

`checkOscillatorWave` throws a `RangeError` on a wave an oscillator node cannot play.

## Analysis

`createAnalyserTap(ctx, source, opts?: AnalyserTapOptions): AnalyserTap` attaches an `AnalyserNode` that only
listens. `fftSize` is a power of two, 32 to 32768, default 2048. The engine's `analyser` tracks its taps and
detaches them on dispose.

| `AnalyserTap` member | Meaning |
|---|---|
| `node` | The `AnalyserNode`. |
| `frequencies(out?)`, `waveform(out?)` | Byte data, sized `frequencyBinCount` and `fftSize` when no array is given. |
| `level()` | RMS over the time-domain window, 0 to 1. |
| `bands(n, out?)` | `n` averaged bands, each 0 to 1, for a uniform, a color, or a pose. Throws unless `n` is a positive integer and `out`, when given, is exactly `n` long. |
| `dispose()` | Detaches. Idempotent. |

## Streaming

`engine.stream(media, opts?: StreamOptions)` plays long audio from an `HTMLMediaElement`, or a URL it makes one for,
through a `MediaElementAudioSourceNode`, rather than decoding it whole. It is a voice on a bus with these
differences:

- **No `when`.** The element starts once it has buffered enough, which is not sample-accurate.
- **No `detune`.** `rate` is the element's `playbackRate`, clamped to 1/16 to 16, and keeps pitch unless the
  element's `preservesPitch` is false.
- **`loop`** defaults to the element's own, and **`offset`** (ms into the media; negative or not finite throws) to
  its playhead.
- **One stream per element.** Streaming an element already streaming stops the earlier voice once the new one
  starts.
- **`crossOrigin`** is set on an element made from a URL; a cross-origin URL needs CORS and `'anonymous'`, or the
  graph receives silence.
- **It counts toward its bus's voice limit** and can be stolen, so music wants a bus of its own. The element ending,
  erroring, being paused by the page, or being reset (`src` changed and `load()`) ends the voice. One that errors or
  refuses to play before playback begins reports `onDrop('failed')` rather than `onDone`, one stopped or paused
  before then `onDrop('stopped')`, and an element made from a URL has its download aborted once the voice ends.

## Testing

The fakes and harnesses in `packages/audio/src/testing/` (`engineHarness`, an unlocked engine on a fake context
whose clock only the test advances; `renderEngine`, a real engine rendered through an `OfflineAudioContext` in a
browser test) are not exported by the package. Inside the repo they are reached through the
`@weasel-js/audio/testing/*` path alias in `packages/core/tsconfig.paths.json`.

## Read from

In `packages/audio`: `package.json`, `README.md`, `tsup.config.ts`, and in `src/`: `index.ts`, `types.ts`,
`createAudioEngine.ts`, `voices.ts`, `voicePool.ts`, `voiceKernel.ts`, `voiceChains.ts`, `voiceDrops.ts`,
`liveVoice.ts`, `buses.ts`, `soundCache.ts`, `resumeWatch.ts`, `param.ts`, `envelope.ts`, `scheduler.ts`,
`tickTimer.ts`, `audioTime.ts`, `synthVoice.ts`, `synthStarters.ts`, `oscillator.ts`, `periodicWave.ts`, `pitch.ts`,
`spatialize.ts`, `patternPlayer.ts`, `patternLoad.ts`, `score.ts`, `scoreBar.ts`, `scoreMood.ts`, `inserts.ts`,
`insertSlot.ts`, `effects.ts`, `biquad.ts`, `impulse.ts`, `patchCheck.ts`, `analyser.ts`, `streamStarter.ts`;
`worklet/workletVoices.ts`, `worklet/protocol.ts`, `worklet/loadVoiceProcessor.ts`, and the doc comments of
`worklet/voiceProcessor.ts`, `worklet/voiceMixer.ts`, and `worklet/voiceGuard.ts`; `graph/types.ts`, `graph/errors.ts`,
`graph/createAudioGraph.ts`, `graph/sources.ts`, `graph/processors.ts`, and the doc comments of the rest of
`graph/`; and `testing/engineHarness.ts` and `testing/renderEngine.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how an insert splice is planned and pumped
(`insertPlan.ts`, `insertPump.ts`, `insertRoute.ts`), the graph's edge and fader machinery (`graph/edges.ts`,
`graph/edits.ts`, `graph/fader.ts`, `graph/transport.ts`, `graph/playhead.ts`, `graph/replace.ts`,
`graph/validate.ts`), and the voice processor's mixing (`worklet/voiceMixer.ts`).
