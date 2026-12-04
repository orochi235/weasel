# audio.graph findings

## An edge's fade-in reports done the moment the context suspends, so `settled()` resolves with the edge frozen part-open
- where: packages/audio/src/graph/fader.ts:55 (createFader → open)
- scenario: on a running context, `graph.connect('a', { output: true })` wires an edge whose fader opens over 15 ms (`atAudioTime`). The context suspends 5 ms in. When the timer fires, `atAudioTime` sees `state !== 'running'` and calls back at once, so `cancelOpen` goes null and `opening()` is false. `edits.busy()` is then false and `settled()` resolves while the gain is held at about 0.33 and finishes its ramp only after resume. b63e927a96 moved `close` and the transport's output fade onto `afterRamp` so they hold through a suspension; `open` still uses `atAudioTime`, so one question ("has this ramp ended?") gets two different answers. It should wait the way `close` does.
- evidence: read (fader.ts open vs close; audioTime.ts atAudioTime fires its callback whenever state is not running, and afterRamp waits on statechange)
- severity: medium
- fix: packages/audio/src/graph/fader.ts
- size: line
- cause: open uses atAudioTime, not afterRamp
- confidence: likely

## A def whose `stop` or `dispose` throws aborts the rest of a stop or teardown, and the graph stays connected to its destination
- where: packages/audio/src/graph/transport.ts:56 (createTransport → stop); packages/audio/src/graph/edits.ts:166 (dispose); packages/audio/src/graph/wrapper.ts:112 (releaseWrapper)
- scenario: a custom source def's `stop` throws. When `graph.stop()`'s fade lands, the `for (const w of deps.all()) stopWrapper(...)` loop exits at that wrapper: every later source keeps running behind a silent output, `deps.onSettle()` is skipped so a pending `settled()` hangs, and the error is thrown from a timer. The same happens in `edits.dispose`/`releaseWrapper` when a def's `stop` or `dispose` throws: every later wrapper is never released, and `teardown` never reaches `output.disconnect()`, so a disposed graph stays wired to `destination`. Start errors are already collected through `startAll` ("every one tried even past one that throws"); stop and dispose have no such handling.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/transport.ts, packages/audio/src/graph/edits.ts, packages/audio/src/graph/wrapper.ts, packages/audio/src/graph/createAudioGraph.ts
- size: function
- cause: no per-wrapper error isolation on stop/dispose paths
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

<!-- done: 2 findings, files read: 13 -->
