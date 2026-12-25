## Nodes built for pruned branches are never disposed
- where: packages/diagram/src/effect/audio/liveSync.ts:232 (syncGraph)
- scenario: Insert a custom processor with a disposal hook behind a source whose factory throws. The processor is built before pruning, then receives no add patch. The successful remainder of the batch records it as owned without disposing it, so the hook never releases its resources.
- evidence: read
- severity: medium
- size: function
- cause: built definitions retained without checking which patches landed
- confidence: sure

## Two stages can claim the same custom node in one edit
- where: packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)
- scenario: A custom factory returns the same cached GraphNodeDef for two stage IDs added in one pipeline update. Neither lookup finds the definition in book.owned yet, so both stages receive wrappers for the same underlying node. Wiring and lifecycle operations are then shared across stages that should have independent nodes or a factory error.
- evidence: read
- severity: medium
- size: function
- cause: ownership check ignores other builds in the current batch
- confidence: sure

## Preview frames accumulate until a consumer acknowledges a render
- where: packages/diagram/src/effect/audio/livePreviews.ts:132 (createLivePreviews)
- scenario: Drive frame() on a standalone live runner with previews enabled while its view is detached. Even after drawn(undefined) acknowledges detachment, every subsequent frame adds a run and bitmap to published indefinitely. With no renders to acknowledge, only the newest unpublished-to-view frame needs to be retained.
- evidence: read
- severity: medium
- size: function
- cause: track ignores the detached state
- confidence: sure

## Bypass goes silent when its only fed input has a different type
- where: packages/diagram/src/effect/audio/plan.ts:52 (throughPort)
- scenario: A custom stage has an unconnected audio input, a fed signal input, and an audio output. Bypassing it chooses the list of audio inputs and finds none fed, so the downstream stage becomes silent. The helper's fallback calls for the first fed input when there is no fed input of the output type.
- evidence: read
- severity: medium
- size: line
- cause: fallback tests port declarations before checking which ports are fed
- confidence: sure

## Bypassing a summing stage can overfill a single-input port without an error
- where: packages/diagram/src/effect/audio/plan.ts:85 (livePlan)
- scenario: Connect two oscillators to the same input of a bypassed Mix, then connect Mix to a custom stage with a single-wire audio input. The planner counts one wire into the custom stage, then expands it into two graph edges to that input. Both oscillators play through a port whose declared limit the planner otherwise enforces.
- evidence: read
- severity: medium
- size: function
- cause: input cardinality checked before bypass expansion
- confidence: sure

## Reset publishes a stopped graph as playing
- where: packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)
- scenario: Reset a playing runner while a scope bitmap is visible. The fresh sync removes the old bitmap and notifies subscribers immediately. A subscriber reading state in that notification sees playing true even though the new graph has never started. The subsequent playing false publication comes too late for that notification.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: reset publishes graph and transport changes separately
- confidence: sure

## Disposed runners retain their subscribers
- where: packages/diagram/src/effect/audio/liveRunner.ts:74 (createLiveAudioRunner)
- scenario: An application keeps a disposed runner in its transport handle and drops the UI that subscribed to it. The runner's emitter still retains each callback and whatever it closes over. Calling subscribe on that disposed handle also registers callbacks even though the runner's disposal contract leaves only drawn active.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: disposal leaves the emitter live
- confidence: sure

## A throwing graph disposal skips retirement of the hook's old runner
- where: packages/diagram/src/effect/audio/useLiveAudioRunner.ts:41 (useLiveAudioRunner)
- scenario: Replace the engine of a hook-owned runner after its last render has shown a bitmap. A custom node's disposal hook throws during synchronous graph disposal, such as with a suspended context. The cleanup exits before adding the old runner to retired, so the hook's retirement pass cannot release its retained previews when the replacement commits.
- evidence: read
- severity: low
- size: line
- cause: retirement bookkeeping follows a fallible dispose call
- confidence: likely

## Files read

packages/diagram/src/effect/audio/liveCore.ts
packages/diagram/src/effect/audio/livePreviews.ts
packages/diagram/src/effect/audio/liveRunner.fixture.ts
packages/diagram/src/effect/audio/liveRunner.ts
packages/diagram/src/effect/audio/liveSync.ts
packages/diagram/src/effect/audio/liveTransport.ts
packages/diagram/src/effect/audio/nodes.ts
packages/diagram/src/effect/audio/patches.ts
packages/diagram/src/effect/audio/plan.ts
packages/diagram/src/effect/audio/scope.ts
packages/diagram/src/effect/audio/stageTypes.ts
packages/diagram/src/effect/audio/startSink.ts
packages/diagram/src/effect/audio/useFollowAudioRunner.ts
packages/diagram/src/effect/audio/useLiveAudioRunner.ts

<!-- done: 8 findings, files read: 14 -->
