## Removing the last tapped stage leaves its old preview in runner state
- where: packages/diagram/src/effect/audio/liveRunner.ts:101 (sync)
- scenario: Draw a scope for a connected oscillator, then delete the oscillator with no change to stage errors. The runner leaves the last run published, and every subsequent frame returns without publishing because there are no taps. The removed stage's bitmap stays retained and the run continues to list the deleted stage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run updates gated on errors or a nonempty tap set
- confidence: sure

## A failed source start is forgotten after an edge-only edit
- where: packages/diagram/src/effect/audio/liveSync.ts:160 (syncGraph)
- scenario: A custom source fails to start while other sources play. Reroute an edge touching that source without replacing it. The structural batch clears its error even though connect and disconnect never retry its start, so the stage appears healthy while silent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: edge endpoints treated as recovered sources
- confidence: sure

## A throwing source stop leaves the runner reporting playback
- where: packages/diagram/src/effect/audio/liveRunner.ts:135 (pause)
- scenario: With a zero-fade graph, a custom source throws from its stop hook. The audio graph tries the remaining stops and stops its transport, then rethrows. The runner skips publishing playing=false, leaving the transport UI in the playing state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state update follows a fallible stop
- confidence: sure

## Numeric NaN and Infinity bypass stage number validation
- where: packages/diagram/src/effect/audio/nodes.ts:27 (givenNumber)
- scenario: Set a numeric stage parameter to Infinity from programmatic input. It passes the parser as a number, while the equivalent input "Infinity" fails the finite check. The invalid stage reaches graph build or the live parameter write instead of failing consistently at plan validation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: number fast path skips finite check
- confidence: sure

## Single-wire input ports sum multiple incoming sources
- where: packages/diagram/src/effect/audio/plan.ts:80 (livePlan)
- scenario: Build a pipeline with two oscillators wired to a custom effect input whose many flag is omitted. EffectPort declares the default capacity as one wire, but the plan emits both connections and Web Audio sums them. The built-in palette explicitly opts into summing on every input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incoming wires ignore port cardinality
- confidence: sure

## The React audio hooks throw during server rendering
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:36 (useFollowAudioRunner)
- scenario: Server-render a component that calls useFollowAudioRunner(null, opts), or a component that calls useLiveAudioRunner before its mount effect creates a runner. React throws for the missing getServerSnapshot argument, so the documented pre-mount plan-error state is unavailable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: external store has no server snapshot
- confidence: sure

## Detaching a caller-owned runner leaves the final rendered bitmap open
- where: packages/diagram/src/effect/audio/useFollowAudioRunner.ts:57 (useFollowAudioRunner)
- scenario: Render a playing caller-owned runner with scopes, unmount its consumer, and dispose the runner. Disposal deliberately preserves its final published bitmap until drawn(undefined). The hook never calls that on detach or unmount, leaving that bitmap open in the retained runner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no render-release notification on detach
- confidence: sure

## Calling play twice clears a start error without restarting the source
- where: packages/diagram/src/effect/audio/liveRunner.ts:124 (play)
- scenario: A source throws on start and its error names the stage. Call play() again without pausing. The runner clears startFailed, but graph.start() returns immediately because its transport is already playing. The promise resolves and removes the error while the source remains silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: start errors cleared before an idempotent start
- confidence: sure

## Ordinary source exceptions never reach their stage's error row
- where: packages/diagram/src/effect/audio/liveSync.ts:185 (startGraph)
- scenario: Supply a custom source whose start throws Error('device unavailable'). The real audio graph rethrows that same error without adding the node id. The play promise rejects, but no stage is marked failed because the runner searches the text for a quoted id. The same source added during playback only yields a warning.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/wrapper.ts, packages/audio/src/graph/createAudioGraph.ts
- size: design
- cause: stage attribution relies on unstructured exception text
- confidence: sure

## A refused structural edit can dispose a definition the live graph still owns
- where: packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)
- scenario: A custom stage factory accidentally returns its current graph definition during a settings edit. Graph validation refuses the replace because the def is already owned and leaves the old graph in place. The runner then calls dispose on that same def, disconnecting the supposedly preserved node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rejected definitions assumed to be freshly owned
- confidence: sure

## Reset can strand the runner on a disposed graph
- where: packages/diagram/src/effect/audio/liveRunner.ts:156 (reset)
- scenario: Reset a paused runner with a custom definition whose dispose throws. The graph tears down synchronously and rethrows. The runner never installs a fresh graph, so later edits and play use the disposed graph and fail instead of recovering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset replaces the graph only after fallible disposal
- confidence: sure

## A graph wiring failure can leave a phantom node that prevents recovery
- where: packages/diagram/src/effect/audio/liveSync.ts:132 (applyStructure)
- scenario: Add a custom stage whose builder returns a node from a different AudioContext. The structural check passes because it validates ids and ports, but AudioNode.connect throws while the graph builds the wrapper before installing the node. The runner nevertheless records the addition as landed. Enabling previews attempts to tap the missing node, and a corrected definition with the same id and settings never gets added because the plan already lists it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: successful structural validation treated as proof every mutation landed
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

<!-- done: 12 findings, files read: 10 -->
