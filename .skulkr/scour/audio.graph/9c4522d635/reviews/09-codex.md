## A failed replacement leaves the current node partially rewritten
- where: packages/audio/src/graph/replace.ts:33 (replaceDef)
- scenario: Replace a playing node with a def whose output was created on a different AudioContext, such as an effect retained during a context rebuild. The cross-context connection throws after the current def was added to outgoing and its input maps may already have changed. The original def still occupies the current slot, settled waits on an outgoing entry with no close scheduled, and teardown can dispose the original def twice. A failed replacement should leave the current node intact.
- evidence: read
- severity: medium
- size: function
- cause: replacement bookkeeping commits before fallible wiring
- confidence: sure

## Patch validation reserves defs that earlier patches release synchronously
- where: packages/audio/src/graph/validate.ts:42 (validatePatches)
- scenario: Move a gain def to a new id by removing an unconnected gain and adding the same def under the new id. Separate calls succeed because remove immediately releases the wrapper and the gain def has no dispose hook. The equivalent patch list fails validation with defInUse, even with fadeMs 0.
- evidence: read
- severity: low
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/edits.ts
- size: design
- cause: preflight reservations only grow
- confidence: sure

## Two graphs can take ownership of the same source
- where: packages/audio/src/graph/edits.ts:42 (checkFree)
- scenario: During a graph rebuild on the same context, add the same file-source def to the old and new graph. Both adds succeed. Start both, then stop or dispose the old graph. Both wrappers use one source shell, so the new graph falls silent while it still reports playing. The second ownership claim should be refused.
- evidence: read
- severity: medium
- size: design
- cause: ownership is checked only within one graph
- confidence: sure

## Patch preflight misses values refused by built-in delay params
- where: packages/audio/src/graph/validate.ts:84 (validatePatches)
- scenario: With a default delay in the graph, check a batch that changes another node's gain and sets the delay time to 2500 ms. The graph delay's default maximum is 2000 ms. check passes, then apply changes the gain and throws at the delay write. The apply contract promises that a value a param refuses is caught before any patch changes the graph.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/validate.ts, packages/audio/src/graph/types.ts, packages/audio/src/graph/processors.ts
- size: design
- cause: preflight has no parameter-specific validation
- confidence: sure

## Disposing a source leaves scheduled-to-stop nodes running
- where: packages/audio/src/graph/sources.ts:51 (sourceShell)
- scenario: Use the same future stop supported by the file-source tests, for example start a looping buffer, schedule stop ten seconds ahead for a cue boundary, then dispose the def when the cue is canceled. end moved the buffer node into ending, so dispose leaves it running into the detached output until the scheduled stop, with its ended handler attached. Disposal should stop and disconnect it immediately.
- evidence: read
- severity: medium
- size: function
- cause: disposal only visits the live slot
- confidence: sure

## A dispose from a source startup hook can start sources after teardown
- where: packages/audio/src/graph/transport.ts:57 (createTransport)
- scenario: With fadeMs 0, start a graph whose first custom source fires a synchronous owner callback that disposes the graph, as when closing its owning view. Teardown clears the graph and disposes all defs, then the original start loop calls the second def's start from its snapshot. A built-in looping source can start a native node after its disposal, with no remaining graph operation to stop it.
- evidence: read
- severity: medium
- fix: packages/audio/src/graph/transport.ts, packages/audio/src/graph/wrapper.ts
- size: design
- cause: startup snapshot survives reentrant teardown
- confidence: sure

## An add that fails on a later port leaves earlier ports wired
- where: packages/audio/src/graph/wrapper.ts:44 (createWrapper)
- scenario: Add a custom two-input effect after rebuilding a context. Its first port is newly created but its second still points to an effect node from the old context. Web Audio refuses the second connection. The first port's wrapper gains were already connected and never cut, and the wrapper was never registered so disposing the graph cannot unwind them.
- evidence: read
- severity: low
- size: function
- cause: wrapper construction has no rollback for completed ports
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

<!-- done: 7 findings, files read: 13 -->
