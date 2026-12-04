## An edge's fade-in counts as finished the moment the context suspends, so `settled()` resolves mid-ramp
- where: packages/audio/src/graph/fader.ts:55 (createFader → open)
- scenario: on a running context, `connect('a', { output: true })` wires the edge, whose fader opens over `fadeMs` (15 ms). Suppose the context suspends 5 ms in, say from an app's visibility handler. `open` waits through `atAudioTime`, which runs its callback as soon as it sees a context that is not running. So `opening()` turns false while the gain is frozen at about a third of the way up. `edits.busy()` then reads false, and `settled()` resolves although a fade is still in flight; once the context resumes, the ramp carries on. Closes do the opposite: since b63e927a96, the fader's `close` and the transport's output fade wait through `afterRamp`, which holds over a suspension until the ramp really ends. `settled()` is documented as "Resolves once no fade is in flight" (types.ts:61), so the open should wait the same way.
- evidence: read (fader.ts `open` uses `atAudioTime`, while `close` and transport.ts `fadeOutput` use `afterRamp`; audioTime.ts:34 fires at once when the state is not `running`; edits.ts `busy` reads `fader.opening()`)
- severity: low
- fix: packages/audio/src/graph/fader.ts
- size: line
- cause: open was left on atAudioTime when the closes moved to afterRamp
- confidence: likely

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

<!-- done: 1 findings, files read: 13 -->
