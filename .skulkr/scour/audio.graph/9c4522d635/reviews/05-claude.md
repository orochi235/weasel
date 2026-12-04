# audio.graph findings

## A graph disposed while sounding never tears down if its context is then suspended
- where: packages/audio/src/graph/createAudioGraph.ts:107 (dispose) with packages/audio/src/graph/transport.ts:35 (fadeOutput)
- scenario: on a running context, `graph.dispose()` while playing defers `teardown` to `transport.fadeOut`, whose completion goes through `afterRamp`. Since b63e927a96, `afterRamp` waits for the clock to run again when the context is suspended mid-ramp. An app that does `graph.dispose(); ctx.suspend()` (pause on unmount, keeping the context for later) leaves the fade parked: sources stay started, every def, fader, tap and the output stay connected, and none of it is released until the app resumes or closes that context — possibly never. The graph already refuses every mutator, so the caller has no way to force it. Holding the ramp makes sense for a live graph's `stop` (the ramp resumes audibly); a disposed graph should tear down at once when the clock stops (its output is silent while suspended), e.g. dispose's fade-out using `atAudioTime`, or a statechange to suspended running `teardown`.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/createAudioGraph.ts, packages/audio/src/graph/transport.ts
- size: function
- cause: dispose's fade inherits afterRamp's wait-for-resume
- confidence: likely

## An edge's fade-in and a replace's new faders stop counting as in flight when the context suspends mid-ramp, so `settled()` resolves early
- where: packages/audio/src/graph/fader.ts:53 (open)
- scenario: `Fader.open` tracks its ramp with `atAudioTime`, which fires at once when the context is not running; `close` and the transport's fades use `afterRamp`, which holds through a suspension (b63e927a96). Connect an edge on a running context, suspend it within the fade: `opening()` goes false, `edits.busy()` is false, and `settled()` resolves while the edge's gain is frozen partway; on resume the ramp carries on, so a fade is in flight after `settled` said none was. The same question — is this ramp still running — is answered two ways for opens vs closes. Fix: track the open with `afterRamp` (its cancel already handles the listener).
- evidence: read
- severity: low
- fix: packages/audio/src/graph/fader.ts
- size: line
- cause: open uses atAudioTime, close uses afterRamp
- confidence: likely

## A def whose `stop` or `dispose` throws inside a fade callback aborts the rest of the loop and leaves `settled` hanging
- where: packages/audio/src/graph/transport.ts:59 (stop's fadeOutput callback); packages/audio/src/graph/edits.ts:73 (sweep); packages/audio/src/graph/createAudioGraph.ts:113 (teardown)
- scenario: `GraphNodeDef` is a public interface, so a consumer def can throw from `stop` or `dispose`. In `stop()`, the fade's `then` runs `stopWrapper` over every wrapper; a throw from the first leaves every later source running behind a silent output, and `deps.onSettle()` after `then()` never runs, so pending `settled()` promises wait for some unrelated later fade. In `sweep`, a throwing `releaseWrapper` skips the remaining leaving nodes (never released) and the `onSettle` call. In `teardown`, a throw in `edits.dispose` leaves the remaining wrappers unreleased and `output` connected to the destination, with `torn` already true so it never retries. `startAll` already shows the pattern for starts: try each, rethrow the first.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/wrapper.ts, packages/audio/src/graph/edits.ts, packages/audio/src/graph/transport.ts, packages/audio/src/graph/createAudioGraph.ts
- size: function
- cause: callbacks iterate defs without isolating throws
- confidence: sure

## `check`'s promise that a throwing `apply` after a passing `check` "has landed every patch" is false for a throwing `set`
- where: packages/audio/src/graph/types.ts:49 (AudioGraph.check doc); packages/audio/src/graph/validate.ts:82 (set case)
- scenario: `validatePatches` checks only that a `set`'s param exists, not its value. `check([{ kind: 'set', id: 'd', param: 'feedback', value: 1 }])` on a delay node passes; `apply` of the same list then throws the delay's feedback RangeError (or `checkParam`'s on a NaN value / non-finite ramp, or the delay's `time` past its `maxTime`) and the param keeps its old value. A caller following the doc (the diagram live runner adopts a batch as landed on exactly this signal) records a value the graph never took and will not resend it. Either `check` should run `checkParam` on each `set` (it cannot see effect-specific ranges), or the doc should say a throwing param write is the one patch that does not land.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/types.ts, packages/audio/src/graph/validate.ts
- size: line
- cause: doc overstates what validation covers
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

<!-- done: 4 findings, files read: 13 -->
