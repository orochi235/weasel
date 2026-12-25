## Successfully built nodes pruned before patching never have their dispose hooks called
- where: packages/diagram/src/effect/audio/liveSync.ts:203 (syncGraph)
- scenario: A custom processor allocates resources in build and has a dispose hook. Its upstream factory fails or its declared wire targets an input the built processor lacks. The processor is built and then pruned before the final diff. A successful empty or partial edit records its unused def as owned without releasing it. Repeated edits can leak those resources.
- evidence: read
- severity: medium
- size: function
- cause: ownership bookkeeping uses all builds instead of installed patches
- confidence: sure

## Two source stages can install the same factory def in one edit
- where: packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)
- scenario: A custom source factory mistakenly caches its def and two stages are added together. Neither sees it in book.owned yet. Each receives a different withStartSink wrapper, so graph.check accepts both and starts or disposes the same underlying def twice. The runner is supposed to detect and report reuse.
- evidence: read
- severity: medium
- size: function
- cause: raw identity is checked only against earlier batches
- confidence: sure

## A refused batch can dispose the same processor def twice
- where: packages/diagram/src/effect/audio/liveSync.ts:207 (syncGraph)
- scenario: Two custom processor stages with no start hook return the same cached def in one update. Graph validation refuses the duplicated identity, but the rejection cleanup calls dispose twice on the same def even though the def contract calls for one disposal.
- evidence: read
- severity: low
- size: function
- cause: rejection cleanup walks stage entries without deduplicating defs
- confidence: sure

## A failed connection can be recorded as live and never retried
- where: packages/diagram/src/effect/audio/liveSync.ts:153 (applyStructure)
- scenario: Add an output wire to an existing source while the edge fader cannot allocate its gain node. The audio graph's connections-that-cannot-be-wired regression test exercises this failure by making createGain throw. The graph drops the edge, but the runner records it as live and publishes no stage error. Sending the same pipeline after allocation recovers emits no connect.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveSync.ts, packages/audio/src/graph/createAudioGraph.ts
- size: design
- cause: apply exceptions are reconciled only for failed starts and missing adds
- confidence: sure

## Detached preview frames retain every bitmap until another draw acknowledgement
- where: packages/diagram/src/effect/audio/livePreviews.ts:132 (track)
- scenario: A caller-owned runner detaches with drawn(undefined) and continues receiving frame() calls from its own loop while it plays. Each call paints new bitmaps and appends a run despite the runner already knowing no render shows them. Memory grows without bound during detachment even though only the newest run needs to survive.
- evidence: read
- severity: medium
- size: function
- cause: track ignores the detached state
- confidence: sure

## Reset publishes errors while still claiming the new graph is playing
- where: packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)
- scenario: A playing runner has a custom source whose first start failed and whose fresh build succeeds. Reset clears the old start error and sync emits the new run before clearing playing. A subscriber reading the synchronous snapshot sees the fresh stopped graph reported as playing.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveTransport.ts, packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: reset publishes the fresh run and stopped transport separately
- confidence: sure

## Bypass feeds every output from the first output's chosen input
- where: packages/diagram/src/effect/audio/plan.ts:93 (livePlan)
- scenario: A registered custom stage has two output ports of different types and one fed input matching each type. Bypassing it sends the first input's audio along both outputs, including a downstream wire whose type matches only the second input. Bypass needs to resolve origins for the specific output each wire leaves.
- evidence: read
- severity: medium
- size: design
- cause: bypass origins are indexed by stage alone
- confidence: sure

## Bypass ignores a fed fallback input when a matching input is unwired
- where: packages/diagram/src/effect/audio/plan.ts:52 (throughPort)
- scenario: A bypassed custom stage declares a signal input and an audio input with an audio output. Only the signal input is fed. The helper promises to fall back to the first fed input if no matching input is fed, but the unwired audio input prevents the fallback and the downstream path falls silent.
- evidence: read
- severity: low
- size: line
- cause: fallback tests declared matching inputs instead of fed matching inputs
- confidence: sure

## A bypassed source counts as feeding a wire even though it supplies no audio
- where: packages/diagram/src/effect/audio/plan.ts:81 (livePlan)
- scenario: A bypassed oscillator and an active source both have wires into the same single-wire input of a custom stage. The bypassed oscillator registers an empty origin list, but the multiplicity check counts its wire as playing. The stage is rejected and loses the one input that actually supplied audio.
- evidence: read
- severity: medium
- size: line
- cause: incoming-wire selection treats empty origins as a feed
- confidence: sure

## A factory reuse error can restore a processor that pruning found unfed
- where: packages/diagram/src/effect/audio/liveSync.ts:127 (buildablePlan)
- scenario: A custom processor returns its existing def when edited, and the source that used to feed it is removed or fails to build while another planned feeder is pruned. The processor is pruned as unfed, then the kept map puts it back without its edges. It stays installed and can keep a preview despite the corresponding unfed stage normally being omitted.
- evidence: read
- severity: low
- size: function
- cause: previously installed nodes are restored after reachability pruning
- confidence: sure

## Disposing a runner leaves its subscriber callbacks registered
- where: packages/diagram/src/effect/audio/liveRunner.ts:77 (dispose)
- scenario: A controller subscribes with a callback capturing its UI and disposes the runner on detach, while a transport owner keeps a reference to the disposed runner. The runner's emitter still holds the callback and captured UI even though state updates have ended. The disposed runner also continues accepting new callbacks.
- evidence: read
- severity: low
- size: function
- cause: subscriber ownership is independent of runner disposal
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

<!-- done: 11 findings, files read: 14 -->
