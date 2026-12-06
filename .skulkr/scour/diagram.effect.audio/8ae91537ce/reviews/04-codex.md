## Removing the final playable node leaves its last preview in the run
- where: packages/diagram/src/effect/audio/liveRunner.ts:102 (sync)
- scenario: Play a file stage with scope previews, then clear the pipeline while it plays. Sync removes every tap but the error map stays empty, so no new run is published. Subsequent frames return undefined with zero taps and the runner keeps the removed stage's bitmap indefinitely. Successful edits while paused also leave removed stages in the run because no frames follow.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/livePreviews.ts
- size: function
- cause: preview reconciliation is gated on error changes
- confidence: sure

## Changing a stage's preview port keeps the old preview key while paused
- where: packages/diagram/src/effect/audio/livePreviews.ts:88 (carry)
- scenario: Pause with a preview showing, then change the first shown port while retaining the same graph node. The runner recomputes the port but leaves the prior run alone when errors are unchanged. Even if another edit changes errors, carry copies the old port-keyed previews wholesale. The new slot stays empty until another frame is drawn.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: function
- cause: carried previews are keyed by the old stage layout
- confidence: sure

## Disposing a runner can close the bitmap the current render still shows
- where: packages/diagram/src/effect/audio/livePreviews.ts:100 (dispose)
- scenario: Commit run A, publish frame B, and replace the hook's engine before B is committed. An existing render can still show A when the runner cleanup calls dispose. Disposal treats B as drawn and closes A immediately, even though the hook retains the retiring runner until a later commit to keep its preview valid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: latest publication is treated as render acknowledgment
- confidence: likely

## Repeating play after a failed start erases the error without retrying the source
- where: packages/diagram/src/effect/audio/liveRunner.ts:124 (play)
- scenario: A custom oscillator's start throws an error quoting its stage ID on the first call. The graph marks transport playing and leaves that source stopped. Press play again without pausing. The runner deletes the prior error, but the graph's start returns immediately because transport is already playing, so the oscillator stays silent and its error disappears.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/transport.ts
- size: function
- cause: unconditional error reset around a no-op start
- confidence: sure

## Source start failures without a quoted stage ID never appear on the stage
- where: packages/diagram/src/effect/audio/liveSync.ts:185 (startGraph)
- scenario: A custom source's start throws Error('device unavailable'), or its native start method throws a DOMException without a stage ID. The graph rethrows the original value. The runner rejects play and sets playing, but never marks the failed source because it searches for quoted stage IDs in the message. A structural add while playing has the same attribution problem, and only the first throw is exposed when multiple sources fail.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/wrapper.ts, packages/audio/src/graph/createAudioGraph.ts, packages/diagram/src/effect/audio/liveRunner.ts
- size: design
- cause: stage identity is inferred from unstructured exception text
- confidence: sure

## Editing wires can clear an error on a source that is still stopped
- where: packages/diagram/src/effect/audio/liveSync.ts:160 (syncGraph)
- scenario: A source fails to start with a message quoting its ID. Add a second connection from that source while playback continues. The connect patch names the source, so sync deletes its broken entry. A connect never reruns start, leaving the same silent source with its error cleared.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: function
- cause: topology edits invalidate source lifecycle errors
- confidence: sure

## A source that recovers on restart keeps the error from its live insertion
- where: packages/diagram/src/effect/audio/liveSync.ts:162 (syncGraph)
- scenario: Add a custom source during playback and have its first start throw an error quoting its ID. Sync records it as broken. Pause and play again after the source becomes available. Its start succeeds, but the error remains in the run because the structural-start failure never entered the runner's startFailed set and play does not republish it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: function
- cause: live-edit start failures are tracked separately from explicit start failures
- confidence: sure

## Pausing from an error subscriber leaves the runner marked as playing
- where: packages/diagram/src/effect/audio/liveRunner.ts:129 (play)
- scenario: Subscribe to the runner and call pause when a source error appears. Play starts the graph, then sync publishes the matching source error and invokes subscribers synchronously. The subscriber stops the graph and drops the transport token. The interrupted play then publishes playing=true, so the UI and preview loop see playback although the graph was stopped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: play publishes transport state after a reentrant notification
- confidence: sure

## Following a caller-owned runner leaves its last preview open after unmount
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:57 (useFollowAudioRunner)
- scenario: Unmount the chart's pipeline audio hook after rendering a scope. Its cleanup calls dispose on the caller-owned runner, which intentionally preserves the newest bitmap until drawn(undefined). The follow hook only acknowledges a run during effect setup and never acknowledges removal on unmount, so that bitmap has no explicit close. Switching to a different caller-owned runner has the same missing acknowledgment for the old one.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/useLiveAudioRunner.ts
- size: function
- cause: render acknowledgment is missing when the display detaches
- confidence: sure

## Simultaneous pipeline and source updates can briefly play the previous file
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:32 (useFollowAudioRunner)
- scenario: While playing with buffer A, commit a new pipeline adding another file stage together with buffer B. The first effect builds and starts the new file with A. The second effect replaces it with B, and the graph crossfades the unintended A node instead of building the new stage once with B.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/audio/liveRunner.ts
- size: design
- cause: one committed input pair is applied as two audible graph edits
- confidence: sure

## Nonfinite numeric controls pass the preflight plan
- where: packages/diagram/src/effect/audio/nodes.ts:27 (givenNumber)
- scenario: A controlled gain value is numeric NaN, as can happen when clearing an input read with valueAsNumber. Before an engine exists, livePlan returns a gain node with NaN and no error. The audio factory refuses that value once a graph is built. The equivalent text value is already rejected in the plan.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the numeric branch bypasses the finiteness check
- confidence: sure

## Bypassing a mix with only its second input fed silences its output
- where: packages/diagram/src/effect/audio/plan.ts:80 (livePlan)
- scenario: Connect an oscillator to input b of a mix and the mix to output. Bypass the mix. The planner chooses a before checking for incoming sound, drops b, then treats the mix as unfed. The generic effect runner's bypass path picks the first matching input that actually has a value, which would carry the b signal through.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bypass chooses a declared port before checking whether it is fed
- confidence: sure

## Type-mismatched wires can be played and create false feedback loops
- where: packages/diagram/src/effect/audio/plan.ts:61 (livePlan)
- scenario: Connect a custom stage's signal-typed output to a built-in gain's audio input. checkPipeline reports a type mismatch, but livePlan accepts it because both port IDs exist and plays the connection. A mismatched return wire between two recognized stages can also make the planner reject stages that have no valid audio feedback loop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wire eligibility checks port IDs without comparing types
- confidence: sure

## The scope can display a steady audible tone as an almost flat line
- where: packages/diagram/src/effect/audio/scope.ts:29 (drawScope)
- scenario: At 48 kHz, the default 96-pixel preview samples a 2048-sample buffer about every 21.55 samples. A full-amplitude sine around 2228 Hz advances about one cycle between displayed samples. The selected points stay near the same phase, and most of the waveform's amplitude disappears from the scope. Covering the sample range of each pixel column would preserve those peaks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: point sampling decimates the waveform without preserving peaks
- confidence: sure

## Rejected graph edits can dispose a definition the live graph still uses
- where: packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)
- scenario: A custom stage factory returns a cached GraphNodeDef with a dispose hook. One stage already uses it. Add a second stage whose factory returns the same def. The graph rejects the add because it already owns that def, but the runner calls dispose on the rejected patch's def, tearing down the first stage in the graph that the failed edit was meant to preserve.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/createAudioGraph.ts, packages/audio/src/graph/types.ts
- size: design
- cause: rejected batch cleanup assumes every returned definition is unowned
- confidence: sure

## A failed node build leaves its unfed downstream stages in the graph
- where: packages/diagram/src/effect/audio/liveSync.ts:65 (prune)
- scenario: Play oscillator → delay → output and edit the oscillator wave to a custom setting its build rejects. Pruning removes the oscillator and its outgoing edge but retains the now-unfed delay and its connection to output. The delay remains tapped and can keep emitting its tail, whereas an equivalent source rejected during settings evaluation leaves the downstream stage out of the plan.
- evidence: read
- severity: low
- fix:
- size: function
- cause: build-time pruning does not recheck downstream input reachability
- confidence: sure

## An inharmonic oscillator setting passes preflight but cannot build
- where: packages/diagram/src/effect/audio/nodes.ts:91 (audioStageNodes)
- scenario: Supply an oscillator wave as a supported audio Waveform partials object, for example through a custom oscillator stage control. The plan calls checkWave, which accepts the object, and the hook reports no error while an engine is absent. createOscillatorNode explicitly rejects that shape when the runner builds the stage.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stage settings use a broader validator than the graph node factory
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
<!-- done: 17 findings, files read: 10 -->
