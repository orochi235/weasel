## Disposal closes a bitmap that the last committed render can still use
- where: packages/diagram/src/effect/audio/livePreviews.ts:102 (dispose)
- scenario: Render and acknowledge frame A, publish frame B, then dispose before React commits B. Disposal treats B as drawn and closes A while the committed render still uses it. Both runs need to stay valid until the consumer acknowledges what it rendered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: newest published run treated as committed
- confidence: sure

## A paused edit can leave a removed stage's waveform in the current run
- where: packages/diagram/src/effect/audio/liveRunner.ts:102 (sync)
- scenario: Play a source with scope previews, pause, then bypass the source or reset the runner. The tap disappears or is rebuilt, but identical error maps suppress publication and the old waveform stays in state. The paused hook requests no frame to replace it. A manual frame also leaves it in place when no taps remain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run invalidation depends on error changes
- confidence: sure

## Pressing play again can clear a source error without retrying the source
- where: packages/diagram/src/effect/audio/liveRunner.ts:125 (play)
- scenario: A custom source throws on start and another plays. The first play rejects and records the failed stage. Press play again while the graph is playing. AudioGraph.start returns immediately, yet the runner erases the recorded error and resolves, leaving the failed source silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure state cleared before a no-op transport start
- confidence: sure

## Rewiring a failed source erases its error while it stays silent
- where: packages/diagram/src/effect/audio/liveSync.ts:160 (syncGraph)
- scenario: A source's start fails while the graph is playing. Move its output wire to another processor. The disconnect and connect name that stage, so sync deletes its recorded error, but neither patch restarts or replaces its source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge edits treated as node recovery
- confidence: sure

## A successful restart leaves an error from a failed live edit on the stage
- where: packages/diagram/src/effect/audio/liveRunner.ts:124 (play)
- scenario: Add a source while playing and let its first start fail with an error naming the stage. The structural edit records it in broken but leaves startFailed empty. Pause and play again after the transient condition clears. The source starts and plays, but its error remains because play only clears errors in startFailed and a successful start triggers no sync.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveSync.ts
- size: design
- cause: inconsistent bookkeeping for transport and live-edit starts
- confidence: sure

## A normal custom source error disappears during a live edit
- where: packages/diagram/src/effect/audio/liveSync.ts:117 (applyStructure)
- scenario: Add a custom source while the graph is playing. Its start hook throws Error('device unavailable'). The graph adopts the node and continues the batch, then rethrows the original error. Sync logs it but publishes no stage error because the message has no quoted stage ID. The node remains silent even though the edit appears to have succeeded.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/createAudioGraph.ts, packages/audio/src/graph/wrapper.ts
- size: design
- cause: stage attribution extracted from arbitrary exception text
- confidence: sure

## Rejected structural edits can strand subsequent node definitions
- where: packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)
- scenario: An edit builds several custom definitions and graph.check rejects the batch. If the first definition's dispose throws while freeing its resources, sync exits immediately. The other newly built definitions never get disposed, and unrelated parameter changes and edit errors are never published.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup aborts on first disposer failure
- confidence: sure

## A throwing source stop leaves the runner marked as playing
- where: packages/diagram/src/effect/audio/liveRunner.ts:135 (pause)
- scenario: Pause while the context is suspended and a custom source's stop callback throws. The graph uses a zero-length fade, switches its playing flag off and stops the wrappers inline. The throw skips the runner's state update, so its subscribers still see playing true and the preview loop can keep running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transport state published only after successful teardown
- confidence: sure

## Pausing in response to a start error can be overwritten by play
- where: packages/diagram/src/effect/audio/liveRunner.ts:129 (play)
- scenario: Subscribe with a callback that pauses on a source error. When play starts some sources but another start throws with its stage named, sync publishes the error and calls the subscriber synchronously. Pause stops the graph and drops the play token, but the outer play then publishes playing true for the stopped graph.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transport update follows a synchronous subscriber notification
- confidence: sure

## Numeric NaN and Infinity bypass stage validation
- where: packages/diagram/src/effect/audio/nodes.ts:27 (givenNumber)
- scenario: A computed gain control contains numeric NaN or Infinity. The same values as strings are rejected in the planner, but numeric inputs are accepted. Before an engine exists the hook shows no error, and live insertion fails at build time while editing an existing gain fails at write time and keeps the old level.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric fast path skips the finite check
- confidence: sure

## A pipeline and source changed together briefly play the new pipeline with the old buffer
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:32 (useFollowAudioRunner)
- scenario: Replace a playing file patch and its buffer in the same render, using a new file stage ID. The first effect builds and starts the new file stage with the previous buffer. The second effect then replaces it with the requested buffer. AudioGraph crossfades the intermediate source, making the old file audible on the new path during the transition.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: design
- cause: one committed input snapshot applied in separate graph edits
- confidence: sure

## Detaching a caller-owned runner never acknowledges its last displayed bitmap
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:57 (useFollowAudioRunner)
- scenario: Mount the hook with a caller-owned runner, play until it displays a preview, and then unmount or pass null. The effect only acknowledges runs on the current runner. Disposing the old runner retains its last bitmap for a later acknowledgment that the hook never sends. A caller that retains the runner keeps the bitmap without an explicit close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview acknowledgment has no detach handling
- confidence: sure

## A mismatched port type still creates an audible connection
- where: packages/diagram/src/effect/audio/plan.ts:64 (livePlan)
- scenario: Load a pipeline with an oscillator's audio output connected to an audio-stage input declared as a different value type. The diagram flags a type mismatch, but the planner sees both IDs and connects the underlying audio ports anyway, even to the engine output if that is the sink.
- evidence: read
- severity: low
- fix:
- size: function
- cause: audio wire filtering checks port IDs only
- confidence: sure

## Files read

packages/diagram/src/effect/audio/livePreviews.ts
packages/diagram/src/effect/audio/liveRunner.ts
packages/diagram/src/effect/audio/liveSync.ts
packages/diagram/src/effect/audio/nodes.ts
packages/diagram/src/effect/audio/patches.ts
packages/diagram/src/effect/audio/plan.ts
packages/diagram/src/effect/audio/scope.ts
packages/diagram/src/effect/audio/stageTypes.ts
packages/diagram/src/effect/audio/useFollowAudioRunner.ts
packages/diagram/src/effect/audio/useLiveAudioRunner.ts

<!-- done: 13 findings, files read: 10 -->
