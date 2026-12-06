## Removing the last tapped stage leaves its preview in the published run
- where: packages/diagram/src/effect/audio/liveRunner.ts:79 (publishErrors)
- scenario: Draw a healthy oscillator in scope mode, then switch to an empty pipeline while leaving scope enabled → sync drops the tap, unchanged empty errors suppress publication, and subsequent frames return no run because there are no taps. The old stage and its bitmap remain in state until another mode or graph change. The new run should drop the removed preview and let the next render release its bitmap.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/livePreviews.ts
- size: function
- cause: preview invalidation depends only on error changes
- confidence: sure

## Disposing a runner closes a bitmap the current render can still show
- where: packages/diagram/src/effect/audio/livePreviews.ts:102 (dispose)
- scenario: A render acknowledges run A, a later frame publishes run B, then the runner is disposed before the render showing B commits → disposal treats B as drawn and closes A immediately even though A is the acknowledged render. When replacing a hook-owned runner, cleanup can occur while the old runner is still displayed. The bitmap must remain open until that display has stopped using it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/useLiveAudioRunner.ts
- size: function
- cause: disposal treats the latest publication as a render acknowledgement
- confidence: sure

## A second Play clears a source error without retrying the source
- where: packages/diagram/src/effect/audio/liveRunner.ts:125 (play)
- scenario: A custom source throws a stage-named error on its first start and the other sources keep playing. Call Play again without pausing → the runner deletes the error, and the graph's start returns early because its transport is already playing. The source remains stopped, but Play now resolves and the stage no longer shows the error.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveSync.ts
- size: function
- cause: error state cleared before a transport no-op
- confidence: sure

## A wiring edit clears the error of a source that is still stopped
- where: packages/diagram/src/effect/audio/liveSync.ts:160 (syncGraph)
- scenario: While playing, add a custom source whose start throws a stage-named error. Next, connect that same source to a second processor → the connect patch clears its broken entry even though it neither starts nor replaces the source. The stage should retain its error until the source is restarted, replaced, or removed.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: function
- cause: edge endpoints are treated as repaired nodes
- confidence: sure

## Ordinary custom source exceptions cannot be associated with their stages
- where: packages/diagram/src/effect/audio/liveSync.ts:185 (startGraph)
- scenario: A custom source start throws new Error('device unavailable') → the audio graph forwards the exception unchanged, and Play rejects while the stage has no error because the message omits its quoted ID. Adding or replacing the source during playback has the same attribution problem in applyStructure. The stage should show the failure regardless of the wording of the exception.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: design
- cause: stage identity inferred from exception text
- confidence: sure

## A subscriber can pause a failed Play and leave playing state true
- where: packages/diagram/src/effect/audio/liveRunner.ts:129 (play)
- scenario: A stage-named source failure makes Play publish a run with an error. A subscriber responds by calling pause() → the graph stops and the transport token is dropped, but the original Play resumes after notification and publishes playing: true. The later pause should determine both graph and published transport state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transport state written after synchronous notification without token recheck
- confidence: sure

## A throwing stop hook leaves the runner reporting playback after the graph stops
- where: packages/diagram/src/effect/audio/liveRunner.ts:135 (pause)
- scenario: Play a custom source, suspend the audio context, and pause while the source's stop hook throws. With zero fade, the graph marks itself stopped and invokes the hook synchronously → pause propagates the exception before publishing playing: false. The hook error can propagate while the public state still reflects the completed stop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state update depends on a nonthrowing stop
- confidence: sure

## A throwing disposal hook strands Reset on a disposed graph
- where: packages/diagram/src/effect/audio/liveRunner.ts:156 (reset)
- scenario: Reset a stopped runner with a custom node whose dispose hook throws → the audio graph completes teardown and throws, so Reset never assigns a fresh graph. Subsequent Play calls use the disposed graph and fail. Reset should leave a usable runner even when old graph teardown reports an error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: graph recreation skipped after teardown error
- confidence: sure

## Non-finite numeric params pass planning while equivalent text fails
- where: packages/diagram/src/effect/audio/nodes.ts:27 (givenNumber)
- scenario: Set an oscillator's numeric frequency value to Infinity, for example after evaluating a division by zero → livePlan includes the oscillator with an infinite frequency and no error, so the hook before engine creation shows no failure. Giving the string 'Infinity' fails immediately. Both representations should be rejected at planning, as the audio factory requires a finite frequency.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric inputs bypass the finite check
- confidence: sure

## Lowering an extended delay time rebuilds a node that can accept the new time
- where: packages/diagram/src/effect/audio/nodes.ts:77 (audioDelay.settings)
- scenario: A running delay is built for a programmatically supplied time of 2500 ms. Lower its time to 2400 ms or back to the palette range → maxTime falls in the settings record, so diffPlans replaces the entire delay and loses its tail. The existing node already accepts the lower time as a level write.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/patches.ts, packages/diagram/src/effect/audio/liveSync.ts
- size: design
- cause: required capacity compared as an exact setting
- confidence: sure

## A failed build leaves stages that depend only on its missing signal in the live graph
- where: packages/diagram/src/effect/audio/liveSync.ts:65 (prune)
- scenario: Connect oscillator → reverb with seconds set to 0 → delay → output. The reverb build fails, yet the delay is still installed, connected to the output, and tapped despite having no input. If the reverb had failed during settings parsing instead, planning would skip the delay for lack of signal. The failure phase should give the same downstream reachability.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/plan.ts
- size: function
- cause: pruning removes only edges directly touching failed nodes
- confidence: sure

## Joint pipeline and source updates briefly play the new wiring with the old buffer
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:32 (useFollowAudioRunner)
- scenario: While playing, a caller commits new wiring that adds a file stage and a new audio buffer in the same render. The pipeline effect adds and starts the new stage using the old buffer, then the source effect replaces it using the new buffer. The first source is opened and crossfaded out even though neither committed configuration calls for it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: function
- cause: one render's configuration is applied in two separate graph transactions
- confidence: sure

## A disposal error aborts cleanup of the remaining refused node definitions
- where: packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)
- scenario: An edit builds several custom definitions, the graph rejects the structural batch, and the first new definition's dispose callback throws → cleanup skips each later fresh definition and the sync exits before sending otherwise valid writes or publishing its errors. Each fresh definition should be released even if one callback throws.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded disposal loop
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
