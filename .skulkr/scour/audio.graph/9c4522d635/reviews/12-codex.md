## Replacing a unity-gain processor with another produces a level dip
- where: packages/audio/src/graph/replace.ts:47 (replaceDef)
- scenario: With a sustained input and a long edit fade, replace a gain-1 node with another gain-1 node. Each signal path passes through both its input fade and its output fade. Halfway through the replacement the two identical signals each contribute 0.25, yielding half the original amplitude where a linear crossfade would keep the level constant.
- evidence: read
- severity: medium
- size: function
- cause: serial gain ramps on both crossfade branches
- confidence: sure

## A replacement with an incompatible AudioContext leaves the live node partially replaced
- where: packages/audio/src/graph/replace.ts:33 (replaceDef)
- scenario: In a graph using one AudioContext, replace a wired gain with a gain def built using a second AudioContext. Native connect throws. The old def was already registered as outgoing, although its faders never begin closing, so settled hangs. If the candidate exposes different port names, the original port and its logical edges have already been removed. A rejected candidate should leave the original graph usable.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts, packages/audio/src/graph/validate.ts
- size: design
- cause: replacement publishes edits before native wiring succeeds
- confidence: sure

## An add that fails on a later input leaves earlier native connections behind
- where: packages/audio/src/graph/wrapper.ts:44 (createWrapper)
- scenario: Wrap a custom effect whose first input is in the graph context and whose second input was accidentally taken from another context. Native connect rejects the second input. The first input's fader remains wired and is never registered for graph teardown. A rejected add should clean up the connections it created.
- evidence: read
- severity: low
- size: function
- cause: missing rollback for partially constructed wrappers
- confidence: sure

## Batch validation reserves definitions after immediate removal
- where: packages/audio/src/graph/validate.ts:42 (validatePatches)
- scenario: Move an unconnected gain def to a new ID by removing its old ID and adding the same def at the new ID. Direct remove then add works because no fade or dispose hook holds the def. The equivalent apply batch fails before the remove because its simulated ownership never releases the def.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/edits.ts
- size: design
- cause: validation models held definitions as monotonically increasing
- confidence: sure

## File disposal leaves scheduled-to-stop sources connected and running
- where: packages/audio/src/graph/sources.ts:51 (sourceShell)
- scenario: Start a looping file source, schedule its stop 30 seconds ahead through the returned def, and dispose it immediately. Stop moved the node from live to ending, so dispose only disconnects the output gain. The buffer source can keep processing until the scheduled stop, and the shell retains it and its ended handler even longer if the context suspends. Disposal should terminate and disconnect all shell voices.
- evidence: read
- severity: medium
- size: function
- cause: disposal only visits the live voice
- confidence: sure

## A synchronous disposal error prevents the replacement source from starting
- where: packages/audio/src/graph/replace.ts:60 (replaceDef)
- scenario: In a playing graph with fadeMs 0, replace a custom source whose dispose hook throws with a looping file source. The old fader closes inline and the disposal error exits replaceDef before startWrapper. The file def is already installed, graph.isPlaying() stays true, and another start skips the file because it has no failed start to retry. The replacement should start even if cleanup of the old def reports an error.
- evidence: read
- severity: medium
- size: function
- cause: inline outgoing cleanup can abort the new source startup
- confidence: sure

## A previous run's delayed ended callback clears the current run's state
- where: packages/audio/src/graph/wrapper.ts:76 (startWrapper)
- scenario: A custom source forwards a native node's queued ended event through the callback supplied to start. With fadeMs 0, stop and restart it before the event for its first run is delivered. Both runs have the same def, so the first callback clears running for the second run. The next graph stop skips the still-active source. The callback should only end the run that received it.
- evidence: read
- severity: medium
- size: design
- cause: ended callbacks are identified by definition rather than source run
- confidence: sure

## Starting from a stop hook can leave later sources stopped
- where: packages/audio/src/graph/transport.ts:63 (createTransport)
- scenario: A custom source registered first has a stop hook that asks the graph to start again, for example to begin a queued preview when it stops. During the stop pass, the nested start restarts the first source and skips the later source because it is still marked running. The outer stop then stops the later source, leaving the graph playing with that source silent. Start and stop need to leave every source following the same transport state.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/wrapper.ts
- size: design
- cause: transport transitions can interleave inside lifecycle callbacks
- confidence: sure

## Delay parameter bounds bypass batch preflight
- where: packages/audio/src/graph/validate.ts:87 (validatePatches)
- scenario: Apply a patch list that adds a node and then sets an existing delay's feedback to 1, as a slider with an inclusive upper endpoint can do. check passes since 1 fits a float32. apply adds the node and only then throws from the delay feedback setter. The documented batch preflight says a set value the parameter refuses leaves the graph unchanged.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/processors.ts, packages/audio/src/graph/types.ts
- size: design
- cause: parameter schema carries setters without their value constraints
- confidence: sure

## Two graphs accept and independently dispose the same source definition
- where: packages/audio/src/graph/edits.ts:41 (checkFree)
- scenario: Use one oscillator def for two audition graphs on the same AudioContext. Both accept it because ownership is checked only against each graph's local wrappers. Starting the second graph shares the first graph's single live oscillator. Stopping or disposing either graph stops the voice heard by the other. The second graph should reject the already-owned def.
- evidence: read
- severity: medium
- size: design
- cause: definition ownership is scoped to a single graph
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

<!-- done: 10 findings, files read: 13 -->
