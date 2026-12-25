## A failed replacement leaves a permanent outgoing def and can splice in part of the rejected processor
- where: packages/audio/src/graph/replace.ts:33 (replaceDef)
- scenario: Replace a working processor with a custom def whose input is from the graph's context but whose output was created in a separate offline context. Input wiring succeeds and output wiring throws. The old def remains current while also counted as outgoing with no close scheduled, so settled() hangs, and the replacement's input fader remains attached. A rejected replacement should leave the original graph intact.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/edits.ts
- size: function
- cause: live replacement state is mutated before wiring succeeds
- confidence: sure

## A zero-fade replacement can leave the new source silent when the old def's cleanup throws
- where: packages/audio/src/graph/replace.ts:55 (replaceDef)
- scenario: While playing with fadeMs: 0, replace a source whose dispose hook throws with a working oscillator. The last close runs cleanup synchronously and propagates the error before startWrapper runs. The new oscillator is installed but silent, and start() while playing skips it because it never failed a start. The new source should start even if cleanup reports an error.
- evidence: read
- severity: medium
- size: function
- cause: synchronous cleanup aborts replacement before source startup
- confidence: sure

## Batch validation rejects def reuse after the batch has already released it
- where: packages/audio/src/graph/validate.ts:42 (validatePatches)
- scenario: With an unconnected gain def at a, apply remove a followed by add b with the same def. Sequential remove and add release it immediately and succeed, but check and apply reject the add before removing anything. The same discrepancy occurs for consecutive replacements that reuse a released def with fadeMs: 0.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts, packages/audio/src/graph/createAudioGraph.ts
- size: design
- cause: simulated def ownership only grows
- confidence: sure

## Batch preflight accepts nodes that cannot be wired into the graph
- where: packages/audio/src/graph/validate.ts:57 (validatePatches)
- scenario: Apply a valid add followed by an add with a gain def from another AudioContext, such as an offline preview context. check passes, then apply adds the first def and throws on connecting the second. The incompatible context is a structural wiring error that should be detected before applying the batch.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts, packages/audio/src/graph/createAudioGraph.ts
- size: function
- cause: validation models port names but omits node context
- confidence: sure

## Failed node construction strands earlier input wiring
- where: packages/audio/src/graph/wrapper.ts:45 (createWrapper)
- scenario: Add a custom multi-input processor assembled from nodes in two contexts by mistake. The first input gets an open fader, then constructing a later input or output fader throws on a cross-context connection. No wrapper is returned or registered and its earlier successful connections are never cut. Failure should unwind all wiring created by the add.
- evidence: read
- severity: low
- size: function
- cause: missing rollback for partially constructed wrapper
- confidence: sure

## A built-in delay's rejected parameter value passes batch preflight
- where: packages/audio/src/graph/validate.ts:83 (validatePatches)
- scenario: Apply an add for a delay with maxTime: 500 followed by a set of time to 650 ms, for example after changing a delay preset. check accepts the finite float32 value, and apply adds the delay before its setter throws on the out-of-range time. The apply contract promises to reject a value the param refuses before anything changes.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/types.ts, packages/audio/src/graph/processors.ts
- size: design
- cause: preflight has no parameter-specific value validation
- confidence: sure

## Disposing a source leaves its scheduled-to-stop voices running
- where: packages/audio/src/graph/sources.ts:51 (sourceShell)
- scenario: Start a built-in oscillator def, schedule stop(ctx.currentTime + 60), then dispose it immediately, as a player can do when deleting a scheduled track. stop has moved the oscillator to ending, so dispose disconnects the shell output without stopping or detaching that oscillator. It remains active until the scheduled deadline, and the ended cleanup waits for the context to run. Disposal should release both live and ending nodes immediately.
- evidence: read
- severity: medium
- size: function
- cause: disposal ignores the ending set
- confidence: sure

## Restarting before a scheduled stop jumps the file playhead forward
- where: packages/audio/src/graph/playhead.ts:50 (createPlayhead.start)
- scenario: Start a ten-second loop at time 0, schedule its stop at 5, then restart immediately at time 2. sourceShell.end has already made the shell available, so the new voice starts at offset 5 while the old voice is still playing offset 2 and remains active for three more seconds. Restart should pick up from the position at the actual handoff, with only one voice playing.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/sources.ts
- size: design
- cause: future stop is treated as a completed stop at restart
- confidence: sure

## A previous run's ended callback can mark a restarted source stopped
- where: packages/audio/src/graph/wrapper.ts:76 (startWrapper)
- scenario: A custom def forwards its native source's asynchronous ended event to the supplied callback. Stop and restart the graph with fadeMs: 0 before the old node's ended event arrives. Its callback sees the same def and clears running on the new run. The next graph stop skips that still-running source, and a later start can call its start again.
- evidence: read
- severity: medium
- size: function
- cause: ended callback checks def identity without checking start identity
- confidence: sure

## Two graphs can take ownership of the same source def
- where: packages/audio/src/graph/edits.ts:41 (checkFree)
- scenario: Reuse one oscillator def across two graphs in the same context, such as during a preview-to-live handoff. Both graphs accept and start it, but the shell uses one live oscillator. Stopping or disposing either graph cuts the other's source, even while the other graph still reports playing. Each graph needs independent source ownership or the second add must fail.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/wrapper.ts
- size: design
- cause: ownership check is local to the graph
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
