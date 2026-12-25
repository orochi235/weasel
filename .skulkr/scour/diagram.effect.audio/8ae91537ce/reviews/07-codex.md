## A node built for a pruned stage never reaches graph ownership or disposal
- where: packages/diagram/src/effect/audio/liveSync.ts:126 (buildablePlan)
- scenario: A custom processor allocates a resource with a dispose hook, but its only upstream factory throws. The processor is built before pruning removes it. With a successful remaining batch, its definition is marked owned without ever being installed or disposed. The processor's allocation should be released.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: built definitions survive pruning
- confidence: sure

## Two newly added stages can install the same factory definition
- where: packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)
- scenario: A custom factory memoizes its definition and two stages of that type are added together. Both pass the ownership check before either is recorded. Their wrappers share the same underlying audio nodes and lifecycle hooks, so removing one can disconnect or dispose resources still used by the other. The second use should be rejected like a reuse from an earlier batch.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: ownership check skips definitions built in the current batch
- confidence: sure

## Disposed runners retain their listeners and report that they are playing
- where: packages/diagram/src/effect/audio/liveRunner.ts:75 (dispose)
- scenario: Play a runner, subscribe, then dispose it while retaining the runner handle. Its graph is disposed, but state.playing remains true and registered listeners remain referenced even though the runner will never publish again. Teardown should settle the transport state and release listeners.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: disposal skips published state and emitter teardown
- confidence: sure

## Frame bitmaps accumulate after the consumer detaches
- where: packages/diagram/src/effect/audio/livePreviews.ts:131 (track)
- scenario: A caller-owned runner continues to receive frames from its host after its preview view detaches and calls drawn(undefined). Each frame keeps another run and its bitmaps indefinitely even though the runner knows no view is showing them. Only the latest run is needed for reattachment.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: tracking ignores the released state
- confidence: sure

## A bypassed stage goes silent when only its differently typed input is fed
- where: packages/diagram/src/effect/audio/plan.ts:52 (throughPort)
- scenario: A custom bypassed stage has an audio input and an alternate signal input, and its first output is audio. Only its signal input is fed by a registered source with a matching signal output. The planner finds the unfed audio input and drops the stage, although throughPort promises to fall back to the first fed input when no matching input is fed.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: preferred type selected before checking which inputs are fed
- confidence: sure

## Bypass can substitute an unrelated source into a differently typed output
- where: packages/diagram/src/effect/audio/plan.ts:83 (livePlan)
- scenario: A custom stage has audio and signal inputs and corresponding audio and signal outputs. Both inputs have sources, and the stage is bypassed. A downstream node wired to the signal output receives the source feeding the first audio output because origins is keyed by stage alone. A bypass should choose the input for the output that the downstream wire actually uses.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: bypass provenance drops output port identity
- confidence: sure

## Reset first publishes a fresh graph as playing
- where: packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)
- scenario: Reset a playing runner after drawing a preview. Sync clears the old previews and immediately notifies subscribers with playing still true, although the old graph was disposed and its replacement has never started. A subscriber can see the impossible state or miss the chance to restart because it reads playing as true. The reset run and stopped state should be published together.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: reset publishes the run before settling transport state
- confidence: sure

## A throwing disposal hook prevents a replaced runner's previews from being retired
- where: packages/diagram/src/effect/audio/useLiveAudioRunner.ts:41 (useLiveAudioRunner)
- scenario: Replace the engine on a mounted hook whose old runner has displayed a preview. A custom node throws from dispose during immediate graph teardown, such as after pausing and letting playback settle. The runner retains its displayed bitmaps pending acknowledgment, but the hook skips recording it as retired when dispose throws. Cleanup should still register the old runner for release.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: retirement bookkeeping follows throwing disposal
- confidence: sure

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
