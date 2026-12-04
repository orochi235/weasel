## `dispose()` followed by a context suspend holds the whole teardown until the context runs again
- where: packages/audio/src/graph/createAudioGraph.ts:108 (dispose), packages/audio/src/graph/transport.ts:34 (fadeOutput)
- scenario: a playing graph on a running context; the app calls `graph.dispose()` and then `ctx.suspend()` in the same teardown, or the OS interrupts the context during the fade. `dispose` takes the fade path (`transport.fadeOut(teardown)`), and since b63e927a96 that fade waits through `afterRamp`, which on a stopped clock short of its end adds a `statechange` listener and waits for the context to run again. If it never does, `teardown` never runs: sources are never stopped, no def's `dispose` runs, taps stay attached, `output` stays connected to the destination, and the listener holds the graph alive, while every mutator already throws "graph is disposed". The `AudioGraph.dispose` doc promises it "cancels fades, stops sources, disposes every def". It should finish teardown when the clock stops, e.g. use `atAudioTime` (which fires at once on a stopped clock) for the dispose fade, or tear down on the `statechange` to a stopped state.
- evidence: read (afterRamp in packages/audio/src/audioTime.ts:52-74, traced from dispose)
- severity: medium
- fix: packages/audio/src/graph/transport.ts, packages/audio/src/graph/createAudioGraph.ts
- size: function
- cause: the dispose fade waits like an edit fade
- confidence: sure

## An edge's fade-in still ends at once on a suspended clock, so `settled()` resolves with the fade frozen mid-ramp
- where: packages/audio/src/graph/fader.ts:55 (open)
- scenario: on a running context, `graph.connect('a', { output: true })` starts a 15 ms fade-in, and the context suspends 5 ms in. `open` waits through `atAudioTime`, which fires its callback at once when the context is not running, so `opening()` turns false and `onSettle` runs. `settled()` resolves while the gain is frozen at about a third and finishes ramping after resume. `close` and the transport's output fade were moved to `afterRamp` in b63e927a96 so that they wait out a suspension, but `open` was not, so the same question (is this fade still in flight across a suspension?) gets two answers. A caller that waits on `settled()` before reading levels or rendering gets a graph that is still moving.
- evidence: read
- severity: low
- size: line
- cause: open left on atAudioTime when close moved to afterRamp
- confidence: sure

## `check` passes a `set` patch with a non-finite value or ramp, which `apply` then skips while `check` claims everything landed
- where: packages/audio/src/graph/validate.ts:83 (validatePatches, case 'set')
- scenario: `graph.check([{ kind: 'add', id: 'g', def }, { kind: 'set', id: 'g', param: 'gain', value: NaN }])` passes, because validation only checks that the param exists. `apply` on the same list adds `g` and then throws `RangeError` from `checkParam` in `edits.set`. The `check` doc says "an apply that throws after a passing check has landed every patch", so a caller that adopts the batch on that basis records gain = NaN, which was never written. `checkParam(value, rampMs)` depends only on the patch, so it is structural in the sense `validatePatches` uses. Calling it there would make `apply` reject the list before changing anything, matching what `check` promises.
- evidence: read
- severity: low
- size: line
- cause: deterministic value check left out of validation
- confidence: sure

## Files read
packages/audio/src/graph/createAudioGraph.ts
packages/audio/src/graph/edges.ts
packages/audio/src/graph/edits.ts
packages/audio/src/graph/errors.ts
packages/audio/src/graph/fader.ts
packages/audio/src/graph/playhead.ts
packages/audio/src/graph/processors.ts
packages/audio/src/graph/replace.ts
packages/audio/src/graph/sources.ts
packages/audio/src/graph/transport.ts
packages/audio/src/graph/types.ts
packages/audio/src/graph/validate.ts
packages/audio/src/graph/wrapper.ts

<!-- done: 3 findings, files read: 13 -->
