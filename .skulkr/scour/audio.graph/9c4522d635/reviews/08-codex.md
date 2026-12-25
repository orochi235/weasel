## A failed replacement leaves the old def permanently marked as fading out
- where: packages/audio/src/graph/replace.ts:33 (replaceDef)
- scenario: Replace a playing node with a def built for a different context, as can happen when reusing nodes after an audio-context rebuild. The native connect throws after the old def enters outgoing and potentially after ports were edited. The old fade callbacks are never installed, so settled() hangs and final teardown can stop and dispose the same old def twice. A rejected replacement should preserve the existing node and its connections.
- evidence: read
- severity: medium
- size: function
- cause: replacement mutates live bookkeeping before staging fallible connections
- confidence: sure

## Batch validation accepts defs that cannot attach to the graph
- where: packages/audio/src/graph/validate.ts:57 (validatePatches)
- scenario: Apply a batch that removes a working node and adds one built against a prior audio context. check() passes, the removal lands, then the new def fails on native connect. check() promises that every patch lands if apply throws after a passing check, and structural errors should leave the graph untouched.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/createAudioGraph.ts, packages/audio/src/graph/edits.ts
- size: function
- cause: validation omits AudioNode context compatibility
- confidence: sure

## An ended notification from a stopped run can clear the restarted source
- where: packages/audio/src/graph/wrapper.ts:76 (startWrapper)
- scenario: A custom GraphNodeDef forwards a native source's asynchronous ended notification. Stop with a zero fade and restart in the same task before the old notification is delivered. The old callback sees the same def and clears running for the new run. The next graph stop skips the live source, and the next start can schedule a duplicate.
- evidence: read
- severity: medium
- size: function
- cause: end callback checks def identity without checking the start invocation
- confidence: sure

## A disconnected wrapper can be started later in the same start pass
- where: packages/audio/src/graph/wrapper.ts:99 (startAll)
- scenario: A custom source's start hook removes a second source that was registered after it, for example to switch between mutually exclusive inputs. The second source is disposed immediately if unconnected, but the captured live-node array still starts it. Its new run has no graph owner to stop it.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/transport.ts, packages/audio/src/graph/edits.ts
- size: function
- cause: start traversal trusts a snapshot across user hooks
- confidence: sure

## Batch validation still holds a def after an immediate removal
- where: packages/audio/src/graph/validate.ts:42 (validatePatches)
- scenario: In a stopped graph, apply a remove followed by an add of the same gain def under a new id. With no edges, remove releases the wrapper synchronously even with the default fade. The calls work separately, but check and apply reject the same sequence because the validation set never releases a def.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts
- size: design
- cause: shadow state records acquisitions and omits synchronous releases
- confidence: sure

## Two graphs can claim the same source and stop each other's playback
- where: packages/audio/src/graph/edits.ts:42 (checkFree)
- scenario: During a graph rebuild on the same context, add a cached oscillator def to the replacement graph while the old graph still owns it. Both adds succeed. The new graph's start sees the existing native oscillator and returns; stopping or disposing the old graph then kills that oscillator while the new wrapper still considers it running.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/wrapper.ts
- size: design
- cause: def ownership is checked only within one graph
- confidence: sure

## Source disposal leaves scheduled stops and ended handlers alive
- where: packages/audio/src/graph/sources.ts:51 (sourceShell.dispose)
- scenario: Use a builtin oscillator def through its declared source hooks, schedule stop one second ahead using the documented context-time argument, then dispose immediately. The oscillator has moved to ending, so disposal disconnects only the output gain. The native oscillator remains scheduled with its handler and connection to that gain until the clock reaches the stop and dispatches ended. If the context stays suspended, cleanup remains pending.
- evidence: read
- severity: low
- size: function
- cause: disposal skips the ending set
- confidence: sure

## A rate change after scheduling a restart leaves its buffer offset stale
- where: packages/audio/src/graph/sources.ts:84 (createFileSourceNode)
- scenario: Start a file at normal speed, schedule its stop and restart one second ahead, then set rate to 2 halfway through that second. The rate write reaches the old native source through sounding(), so it consumes 1.5 seconds of buffer before stopping. The successor was already scheduled at the 1-second offset and repeats half a second of material.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/playhead.ts
- size: design
- cause: future restart snapshots an offset while the preceding source remains mutable
- confidence: sure

## Removing a source from inside its start hook skips its stop
- where: packages/audio/src/graph/wrapper.ts:76 (startWrapper)
- scenario: A custom source starts its native oscillator and synchronously notifies its host, which removes the same source. With no edges or a zero fade, removal runs stopWrapper before startWrapper sets running. The hook returns and marks the now-released wrapper running, so the graph never calls its stop hook. A source that uses its optional dispose hook only for unrelated resources can leave its oscillator running.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts
- size: design
- cause: teardown cannot see a start invocation in progress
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

<!-- done: 9 findings, files read: 13 -->
