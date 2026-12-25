## A pruned downstream node leaks its freshly built definition
- where: packages/diagram/src/effect/audio/liveSync.ts:233 (syncGraph)
- scenario: Add a source feeding a custom processor whose build allocates a disposable resource. If the source factory throws, planning prunes the processor after its factory has already run. The processor never gets an add patch, but its definition is recorded as owned and never disposed. Retrying the same edit repeats the allocation.
- evidence: read
- severity: medium
- size: function
- cause: definitions built before pruning are treated as installed
- confidence: sure

## Two new source stages can take ownership of the same definition
- where: packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)
- scenario: A custom source factory caches a definition with start, stop and dispose hooks. Add two stages of that type in one update. Neither build sees the raw definition in owned yet, and withStartSink gives each patch a distinct wrapper, so graph.check accepts both. The graph starts the same underlying source through both wrappers and disposes it twice.
- evidence: read
- severity: medium
- size: function
- cause: ownership is checked only against earlier batches, before wrapping obscures identity
- confidence: sure

## Reset publishes a fresh run as playing after the graph has stopped
- where: packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)
- scenario: Reset a playing oscillator with a visible scope bitmap. The fresh sync clears the old preview and synchronously notifies subscribers while state.playing is still true, although the replacement graph has never started. A subscriber that frames on each playing notification can draw a preview of the stopped graph during reset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveCore.ts
- size: function
- cause: reset publishes the run and transport state separately
- confidence: sure

## A bypassed source can silence a mix that has another live input
- where: packages/diagram/src/effect/audio/plan.ts:82 (livePlan)
- scenario: Wire one oscillator into Mix input a and a second oscillator into b, wire Mix to Output, then bypass both the first oscillator and Mix. The bypassed oscillator registers an empty origin list. Mix treats a as fed and selects it, then drops itself when that list expands to zero sources. The oscillator at b should pass through as the first input that supplies audio.
- evidence: read
- severity: medium
- size: line
- cause: empty origin lists count as fed inputs
- confidence: sure

## Bypass discards a fed fallback port when a matching port is unwired
- where: packages/diagram/src/effect/audio/plan.ts:52 (throughPort)
- scenario: A custom bypassed stage declares a matching input for its first output and another input of a different type. Wire a recognized custom source into only the other input. The matching input wins the candidate selection even though it is unwired, and no audio passes through. The stated fallback is the first fed input when no matching input is fed.
- evidence: read
- severity: low
- size: line
- cause: type preference is applied before filtering for feed
- confidence: sure

## Frames accumulate bitmaps after the consumer explicitly detaches
- where: packages/diagram/src/effect/audio/livePreviews.ts:132 (track)
- scenario: A caller owns a playing runner and drives frame from its own animation loop. Its preview view detaches and calls drawn(undefined) while the runner keeps producing frames for later attachment. The detach call retains the newest run as documented, but every later frame appends another bitmap until a view attaches or the runner is disposed, even though no render can show any of the superseded frames.
- evidence: read
- severity: medium
- size: function
- cause: track ignores the released state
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
<!-- done: 6 findings, files read: 14 -->
