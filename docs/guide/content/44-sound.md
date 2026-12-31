# 44. Sound

Chapters 41 to 43 moved things on frames. Sound cannot ride a frame: it is heard on a clock of its own, run by the
audio hardware, and a start that misses its moment by a few milliseconds is audible. This chapter covers
`@weasel-js/audio`, the engine that books every sound ahead on that clock: its voices and buses, the synth voices
that need no files, patterns of notes, positions in space, and effects and analysis. It ends with where in an app's
pipeline a sound belongs. The example is a side example: Stoat's first document on one editable canvas, which
clicks when a box you drag snaps into line, over a small lab that plays a pattern of notes at a tempo you set.

```weasel-embed
chapter: 44
width: 832
height: 600
```

Nothing sounds until you press Sound: the status at the toolbar's end reads On once the browser lets audio run. The
volume opens at a quarter of full level, since you may be wearing headphones. Drag Start up toward the group's top
edge, and it clicks as it snaps into line; the Booked log lists the click with the audio-clock time it was booked
for and how far ahead of the clock that was. Untick Snap and drag again: the box moves freely and nothing is
booked. Press Play in the lab and the pattern loops, each note logged as it is booked. Move the Tempo slider, and
the notes close up or spread out from the next step.

## Why frames cannot trigger sound

A frame is the wrong moment to start a sound. Frames jitter by a few milliseconds, which the eye forgives and the
ear does not, and they stop when nothing animates. So the engine never starts a sound on a frame. Every start is
**booked** on the audio clock, `AudioContext.currentTime`, which the engine reports in milliseconds as
`engine.now()`. A **lookahead scheduler** wakes every 25 ms and fires everything due within the next 100 ms,
handing each its own time, which goes to Web Audio's `start(when)`. The audio thread then starts it on that sample,
whatever the main thread is doing.

A play booked inside that window does not wait for the next pass: it fires at the end of the task that asked for
it. By then the audio clock may have moved on, so the example books its click a few milliseconds past `now()`, and
starts its pattern with the same lead:

```ts
--8<-- "stoat/src/steps/44-sound/click.ts:click-lead-ms"
```

The scheduler wakes from a timer that runs in a Worker, since a hidden tab clamps main-thread timers to a second or
more. The audio clock cannot be paused or rescaled, so pausing a clock or the animator (Chapter 41) does not pause
sound. It is also the one clock the audio package reads. The package runs on neither blits nor `@weasel-js/clock`,
and a blits voice and an audio voice share a word and nothing else.
[Lookahead scheduling](reference/08-motion/10-sound.md#lookahead-scheduling) covers late passes and what a
suspended context does to a booking.

## The engine

`createAudioEngine(options)` makes an **engine**, which owns one `AudioContext` and plays **voices**, each a single
playing of a sound, through named mix **buses**. Each bus is an input, a chain of insert effects, and a fader, into
a master gain. The first bus named is where a voice goes when it names none; the example names two, `ui` for clicks
and `music` for the lab's notes.

A browser creates an `AudioContext` suspended until the page has had a user gesture: a click, a tap, or a key, the
browser's user activation, which is not a weasel gesture. A voice played while the context is not running is
**dropped**, not queued, so an app that starts sound on load is silent until the reader happens to click. The
example makes its engine inside the Sound button's press, where the browser lets the context run, and calls
`unlock()`, which resumes a context that opened suspended:

```ts
--8<-- "stoat/src/steps/44-sound/engine.ts:toggle-engine"
```

The engine also listens on `window` for presses and keys while its context is not running, and unlocks on the
first, so an engine made earlier starts on the reader's first click anywhere. The example waits for its own button
so the page says plainly why it is silent and how to start it.

A browser can refuse at either step. It may refuse the resume, which rejects `unlock()`; the example keeps the
engine, whose listeners try again on each later press. Or it may refuse to make a context at all, as when the page
already holds as many as it allows; then `createAudioEngine` throws, and the example leaves Sound unpressed. Either
way the status says what to press. A second press of Sound disposes of the engine, which stops every voice, ends
the timer's Worker, and closes the context it made.

An engine that exists is not yet one that plays, since its context may be waiting for a press or be suspended later
with the tab. `engine.state()` says which, and the example books and logs nothing unless it reads `'running'`.

The volume slider sets every bus's fader with `bus(name).setGain(value, rampMs)`, ramped over 50 ms so a drag does
not crackle. A bus also mutes, solos, and limits how many voices sound on it at once, stealing the oldest or the
quietest when full. Sound files load with `engine.load(url)` into a **sound handle**, played with
`engine.play(handle, options)`; the example plays no files.
[The engine](reference/08-motion/10-sound.md#the-engine), [Voices](reference/08-motion/10-sound.md#voices), and
[Buses](reference/08-motion/10-sound.md#buses) have every option.

## Synth voices

`playNote(options)` plays a synthesized note, and `playNoise(options)` a band of noise: oscillators or a noise
loop, through an optional filter, under an ADSR envelope (attack, decay, sustain, and release). Each is a voice
like a buffer's, with the same handle, bus, and booking. The click is a high triangle wave gated for 6 ms, which
dies away over its release:

```ts
--8<-- "stoat/src/steps/44-sound/click.ts:click"
```

A `pitch` is hertz, a name such as `'C#4'`, or `{ midi }`. A `wave` is one of Web Audio's four shapes, a list of
harmonic amplitudes, or `{ partials }`, sines at any ratio of the pitch, for bells and metal. `duration` is the
gate: how long the note sounds before its release begins. Leave it out and the note holds until `release()` on its
handle.

By default a synth voice's nodes are built when the scheduler fires, on the main thread, so a stall longer than the
lookahead starts it late. With `synthVoices: 'worklet'` the engine posts each voice at the call to an
`AudioWorkletProcessor`, one per bus, that renders it on the audio thread, so a voice booked before a stall starts
on time. [Synth voices](reference/08-motion/10-sound.md#synth-voices) covers filters, glides, noise colors, and the
kernels that render the same voices as plain samples.

## Patterns and notes

`createPatternPlayer(engine, options)` is a step sequencer. A **pattern** is a list of events, each on a `step`,
and a tempo in beats per minute with a number of steps to a beat says how long a step is. The lab's pattern is
eight notes, one to a step, with two steps to a beat:

```ts
--8<-- "stoat/src/steps/44-sound/pattern.ts:steps-per-beat"
```

Each step is one booking on the engine. When it fires, it books that step's notes at their exact times and then
books the next step, so nothing is booked further ahead than the lookahead. That is why `setTempo` reaches the next
step not yet booked, rather than the next pass. A step that fires more than a step late skips ahead to the next
step still ahead of the clock, keeping time, rather than playing the missed ones in a burst. `onStep` hears each
step as it is booked, up to a lookahead before it sounds, which is where the log and the lab's readout come from.

Play makes the player at the press but starts it only once the context is running, so the first note is heard
rather than dropped. The start takes the same `BOOKING_LEAD_MS` as the click. A step that fires late, but less than
a step late, still plays at once, so the log shows the time its note really starts, with nothing ahead, rather than
the step's own time, which `onStep` hears:

```ts
--8<-- "stoat/src/steps/44-sound/pattern.ts:toggle-pattern"
```

The tempo is the instrument's one lever, a config field with both bounds, so the lab draws it as a slider and a
drag of it is one undo step (Chapter 33):

```tsx
--8<-- "stoat/src/steps/44-sound/patternInstrument.tsx:pattern-config"
```

The lab is a `<Lab>` with one instrument and one trial, dark as Chapter 33's labs are. It offers no way to add a
trial or clone this one, since a second would play into the same log, where its notes could not be told from the
first's:

```tsx
--8<-- "stoat/src/steps/44-sound/PatternLab.tsx:pattern-lab"
```

The lab renders its trial inside its own chrome, far from the component that holds the engine, so a React context,
`SoundContext`, hands the trial the engine and the log.

A step may be fractional, for swing, and a note's `length` is its gate in steps. The package also writes music from
a mood and a seed, which [Generative scoring](reference/08-motion/10-sound.md#generative-scoring) covers.

## Space

A voice given a `position` is placed against a **listener** the engine holds, set with `engine.setListener(point)`.
A point is `{ x, y, z? }` in the scene's own units, with `z` read as 0 when absent, so a 2D scene and a 3D one
place sounds the same way. Gain falls with distance from the listener, and pan follows the offset along the
listener's right, both computed by `spatialize(source, listener, options)`, a pure function with no Web Audio in
it. A canvas that wants a box to sound from where it is sets the listener to the view's center as the view moves.
The example places nothing: a click under the pointer is where the reader is looking anyway.
[Space](reference/08-motion/10-sound.md#space) has the rolloff options.

## Effects and analysis

Each bus holds an ordered **insert chain** between its input and its fader:
`engine.bus('music').inserts.add(effect)`. The package ships a filter, a reverb with a synthesized impulse, a
delay, and a compressor, and any pair of Web Audio nodes serves as an effect. Adding, removing, moving, or
bypassing an effect crossfades, so an edit while sound plays never clicks. `engine.analyser(bus)` taps a bus
without changing what it plays, and answers its level, spectrum, waveform, or a few averaged bands, the numbers a
meter or a pulsing shape reads on each frame. A frame may read sound; it never starts it.

The example uses neither. The package also hosts a node graph that can be edited while it plays, and streams long
media without decoding it whole. [Insert effects](reference/08-motion/10-sound.md#insert-effects),
[The patchable graph](reference/08-motion/10-sound.md#the-patchable-graph),
[Analysis](reference/08-motion/10-sound.md#analysis), and [Streaming](reference/08-motion/10-sound.md#streaming)
have them all.

## Sound from an action

A sound for something the reader does belongs at the moment the app knows it happened, read from the part of the
pipeline that decided it. That place differs by sound:

| The sound marks | Read it from |
|---|---|
| A command finishing: a delete, a paste | The action, after its ops apply (Chapter 9). |
| A drag's snap taking hold | The snap readout's store (Chapter 19). |
| A moment in an animation | The timeline's event track, booked on the engine's clock. |

The click marks a snap, and the action that runs the drag does not decide snaps: it asks its snap session for a
point on each frame and takes the answer (Chapter 19). So the action is the wrong place to listen, and so is the
dispatcher, which hears the drag and not the snap. The session writes what each frame's answer met to the store of
the **`snapReadout` dep**, which the readout layer draws from. The same store says whether a snap holds the drag:
its `held()` turns true on the frame a target takes hold, and false on the frame it lets go or the drag ends.

`SnapClick` reads that store from inside the canvas, where the canvas's deps are in scope (Chapter 10), and books a
click each time `held()` turns true:

```tsx
--8<-- "stoat/src/steps/44-sound/SnapClick.tsx:snap-click"
```

The store also holds its marks, but marks appearing are not a sign of a snap. Other writers put marks there too,
such as the alignment preset's Alt-hover distances, and a grid line takes hold without drawing any. Only the snap
session turns `held()` true.

The canvas runs Stoat's preset beside Chapter 19's alignment preset, which offers the lines a box snaps to, and the
Snap checkbox turns the canvas's `snap` prop on and off:

```tsx
--8<-- "stoat/src/steps/44-sound/Sound.tsx:alignment"
```

For an animation, a timeline takes `booking: { clock: engine }`, and an event with a `book` callback is handed its
true time on the engine's clock, a lookahead ahead of the playhead
([Booking events ahead](reference/08-motion/04-timelines-and-clips.md#booking-events-ahead)).

## Testing the step

```tsx
--8<-- "stoat/src/steps/44-sound/Sound.browser.test.tsx"
```

The tests read the Booked log, which shows every booking's time on the engine's clock, so they need neither
speakers nor a wait on the wall clock. A drag books nothing before Sound is pressed or with Snap unticked. With
both on, a drag that lines Start up with the group books one click, `BOOKING_LEAD_MS` ahead. The pattern's notes
come in order, booked a whole number of steps apart at the lab's tempo. Each press of Sound is a real one, sent
through `userEvent`, because the browser counts nothing less as user activation.
