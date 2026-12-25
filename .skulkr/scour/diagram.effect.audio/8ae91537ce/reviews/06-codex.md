## A build discarded by pruning never gets disposed
- where: packages/diagram/src/effect/audio/liveSync.ts:126 (buildablePlan)
- scenario: Add a custom processor with a disposal hook downstream of a file stage while no source buffer is supplied to a custom upstream factory that fails during build. The processor is built before pruning and removed from the resulting plan once the upstream build fails. Its def never reaches the graph, its hook never runs, and sync still records its ports and ownership. Only defs actually handed to the graph should be recorded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning the plan without pruning and releasing its built defs
- confidence: sure

## Two stages can install wrappers around the same source def
- where: packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)
- scenario: A custom source factory returns its cached def for two stages added in one update. Both pass the ownership check and withStartSink creates distinct wrapper objects, so graph validation accepts them and both attempt to start and dispose the same underlying source. The second stage should be rejected as sharing a def.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw identity checked only against previous batches
- confidence: sure

## A subscriber reset can publish a stopped state after a newer transport action
- where: packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)
- scenario: Reset while playing with a preview visible. The new run is published before playing becomes false, so a subscriber sees the fresh stopped graph reported as playing. A subscriber that resets or disposes in response can also be followed by the outer reset publishing another state. The fresh run and stopped status should be published together.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: reset publishes graph and transport state separately
- confidence: sure

## A muted source still blocks another wire into a single-wire input
- where: packages/diagram/src/effect/audio/plan.ts:94 (livePlan)
- scenario: Feed a custom processor's single-wire input from an active oscillator and a bypassed oscillator. The bypassed oscillator has no inputs and supplies an empty origin list, but its wire still participates in the crowding check. The processor fails even though exactly one wire carries sound.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty bypass origins count as active feeds
- confidence: sure

## Bypass ignores a fed fallback input when a same-type input is silent
- where: packages/diagram/src/effect/audio/plan.ts:52 (throughPort)
- scenario: A custom stage has an audio output, an unwired audio input and a wired input of a second compatible signal type. Bypass leaves it silent even though the helper's stated fallback is the first fed input. This runner already accepts matching wire types other than audio for custom node types.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback depends on declared port types instead of fed ports
- confidence: sure

## Drawing after detaching a consumer accumulates its offscreen frames
- where: packages/diagram/src/effect/audio/livePreviews.ts:132 (createLivePreviews)
- scenario: A caller-owned runner keeps producing frames while its preview panel is detached. The panel calls drawn(undefined) as documented, but each subsequent frame still appends a run and its bitmaps until attachment or disposal. Once no render holds an older run, only the latest offscreen frame needs to survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame publication ignores the acknowledged detached state
- confidence: sure

## A disposed runner continues retaining subscribers
- where: packages/diagram/src/effect/audio/liveRunner.ts:74 (createLiveAudioRunner)
- scenario: A caller keeps a disposed runner around while swapping sessions. Its old subscriber closures remain in the emitter, and subscribe still registers new ones on that disposed instance. Disposal should release existing listeners and later subscriptions should have no effect.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: emitter lifetime is independent of runner disposal
- confidence: sure

## A source that throws undefined makes play resolve successfully
- where: packages/diagram/src/effect/audio/liveTransport.ts:27 (play)
- scenario: A custom source start callback propagates the undefined rejection reason stored by an external loader. Graph transport throws that reason and the stage gets an error, but play resolves. The same failed start with an Error rejects play.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveSync.ts
- size: line
- cause: undefined represents both a caught error and success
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
