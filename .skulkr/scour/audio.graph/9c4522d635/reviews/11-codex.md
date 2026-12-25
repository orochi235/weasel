## Batch validation rejects defs already released by earlier patches
- where: packages/audio/src/graph/validate.ts:42 (validatePatches)
- scenario: Remove an unconnected gain node and add its def under a new id. The individual calls work because removing a node with no edges releases it synchronously. The same patches in apply or check throw defInUse because the simulated set of held defs only grows.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts
- size: design
- cause: simulation never releases defs
- confidence: sure

## Batch preflight accepts delay settings the live setter rejects
- where: packages/audio/src/graph/validate.ts:85 (validatePatches)
- scenario: Batch a gain change and a delay time of 1500 ms on a delay configured with maxTime 1000 ms. check succeeds and apply changes the gain before the delay setter rejects the time. The apply contract says a value refused by a param throws before anything changes.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/types.ts, packages/audio/src/graph/processors.ts, packages/audio/src/graph/edits.ts
- size: design
- cause: preflight has no per-param range validation
- confidence: sure

## A replacement wiring error leaves the live wrapper partially replaced
- where: packages/audio/src/graph/replace.ts:33 (replaceDef)
- scenario: Replace a playing gain with a valid gain def from a second AudioContext. The new input connection throws, but the old def is already in outgoing as well as live and no close was scheduled. settled hangs, and teardown can stop and dispose the same def twice. The rejected replacement should leave the old wrapper intact.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/edits.ts
- size: function
- cause: replacement commits bookkeeping before wiring succeeds
- confidence: sure

## Failed add can leave earlier input faders connected
- where: packages/audio/src/graph/wrapper.ts:44 (createWrapper)
- scenario: Add a custom two-input def assembled from two AudioContexts, with the local input first. Wiring the foreign input throws. The first fader remains connected to the caller-held local input, and the graph has no wrapper to cut it on disposal.
- evidence: read
- severity: low
- size: function
- cause: partial wrapper construction has no rollback
- confidence: sure

## A throwing outgoing dispose leaves the replacement source silent
- where: packages/audio/src/graph/replace.ts:56 (replaceDef)
- scenario: With fadeMs 0, replace a playing custom source whose dispose throws with an oscillator. The old fader closes inline and the dispose error escapes before startWrapper runs. The replacement is installed but silent, and graph.start while playing skips it because failed is false.
- evidence: read
- severity: medium
- size: function
- cause: synchronous cleanup error skips replacement startup
- confidence: sure

## A late end callback can clear a newer run of the same source
- where: packages/audio/src/graph/wrapper.ts:78 (startWrapper)
- scenario: A custom scheduled source calls its saved ended callback from a native ended event. Stop the graph, restart the same def before that event is dispatched, and let the old callback run. It clears the new run's running flag, so the next graph stop skips that run.
- evidence: read
- severity: medium
- size: function
- cause: ended callback checks def identity but lacks run identity
- confidence: sure

## Disposal leaves stopped native sources connected until their ended events
- where: packages/audio/src/graph/sources.ts:51 (sourceShell)
- scenario: Start an oscillator while the context is suspended, then dispose the graph before resuming. Wrapper teardown calls stop first, moving the native node into ending. Shell dispose ignores ending, leaving the native node connected to the shell and its event handler attached until an ended event, which can wait for rendering to resume.
- evidence: read
- severity: medium
- size: function
- cause: disposal cleans only the live source
- confidence: sure

## Two graphs can take ownership of the same source def
- where: packages/audio/src/graph/edits.ts:126 (add)
- scenario: Feed two buses by adding one oscillator def to two graphs on the same engine context. Both graphs accept it and both mark it running, although its shell starts only one native oscillator. Stopping either graph stops the other graph's oscillator, and disposing either shell disconnects both graphs' feeds. Def ownership should be exclusive while held.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/wrapper.ts
- size: design
- cause: def ownership is tracked per graph
- confidence: sure

## A source hook can stop the graph while startup continues

- where: packages/audio/src/graph/transport.ts:57 (createTransport)
- scenario: With fadeMs 0, a custom source starts its native node and synchronously calls graph.stop from its start hook. stop sees the current wrapper as stopped because startWrapper has yet to set running. Startup then marks that wrapper running and starts subsequent sources from its snapshot. The graph reports stopped while those sources keep running behind its muted output, and a second stop does nothing.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/wrapper.ts
- size: design
- cause: startup assumes source hooks cannot change transport state
- confidence: sure

## A source ending during replacement is stopped again on release

- where: packages/audio/src/graph/wrapper.ts:78 (startWrapper)
- scenario: Crossfade away from a custom finite source just before its scheduled end. It calls ended during the crossfade, but the callback only updates the live def and leaves its outgoing entry marked running. Cleanup then calls stop on an already-ended source, which can throw for a custom def expecting stop only while active.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/replace.ts
- size: design
- cause: outgoing running state is disconnected from the end callback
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

<!-- done: 10 findings, files read: 13 -->
