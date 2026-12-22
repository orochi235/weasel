## A carry can enter a surface that a leave callback just hid
- where: packages/routing/src/interactions/carry/carry.ts:140 (startCarry)
- scenario: Drag off one registered panel toward another. The old panel's leave callback opens an overlay over the next panel or hides it without unregistering it. The next panel still receives enter, and if this was the release step it can receive drop through the overlay. The destination should be hit-tested after the leave callback.
- evidence: read
- severity: medium
- size: line
- cause: stale hit test across callback
- confidence: sure

## A missed control release edits at the later hover position
- where: packages/routing/src/interactions/controlDrag/controlDrag.ts:124 (controlDragAction)
- scenario: Drag a slider, release where the document misses the pointerup, then move back onto the page over a different value. The first buttonless move is reported as a missed release, but its coordinates set moved and editRun places and commits that value. A segmented bar can likewise sweep new segments between the last held sample and the later hover. An already-open run should finalize the last held placement without applying the hover point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/editRun.ts, packages/routing/src/interactions/sweep/sweep.ts
- size: design
- cause: missed release represented as a known endpoint
- confidence: sure

## A sweep keeps entering items after synchronous cancellation
- where: packages/routing/src/interactions/sweep/sweep.ts:204 (createSweepDrag)
- scenario: In a segmented bar, an onChange callback from the first item of a sweep synchronously unmounts the bar or replaces its drag root. SegmentSweeper uses flushSync around run.reach, so teardown can happen while travelFrom calls the first enter, before travel is assigned. The cancel then skips run.end and the interrupted move can continue sampling. Cancellation after travel is assigned can also leave the current sampling loop running after run.end.
- evidence: read
- severity: medium
- size: function
- cause: sweep lifecycle published after callbacks and unchecked during sampling
- confidence: sure

## A throwing cancellation callback strands the other control drags during root teardown
- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:149 (attach.dispose)
- scenario: A primary pen and a primary mouse have drags on the same control root. The root is removed, and the first drag's cancel callback throws. cancelHeld exits its loop and dispose skips dispatcher and key-listener cleanup. The other session can remain active against the old root after the hook has discarded its attachment.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: fail-fast teardown across multiple sessions
- confidence: sure

## A retired attachment can clear its replacement
- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:165 (createControlDragInput)
- scenario: Switch the root with two active drags. The first canceled run's callback synchronously starts a drag on the replacement root. When the last old run ends, its idle callback clears the replacement's attachment, so check and the next root teardown no longer reach that live run.
- evidence: read
- severity: low
- size: function
- cause: idle callback clears shared attachment without checking ownership
- confidence: sure

## Reserved-key detection misses aliases accepted by routing
- where: packages/routing/src/interactions/browserReservedKeys.ts:99 (keysOf)
- scenario: Pass a typed key spec with key Space and mod required on macOS, or key Esc with mod and alt required. The binding matcher normalizes these names to the space character and Escape, but the reserved-key check compares the lowercased aliases directly, missing Spotlight and Force Quit respectively.
- evidence: read
- severity: medium
- size: line
- cause: key aliases bypass shared normalization
- confidence: sure

## An exception applying the release point skips sweep finalization
- where: packages/routing/src/interactions/sweep/sweep.ts:205 (createSweepDrag)
- scenario: Release a segmented sweep over a new segment between pointermove samples. Its enter callback invokes the application's change handler, which throws. The pointer run is already ending and the sweep never invokes its end callback to clear the caller's sweep state. The action form has the same ordering at line 172.
- evidence: read
- severity: medium
- size: function
- cause: finalization follows a fallible callback without finally
- confidence: sure

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/controlDrag/controlDrag.ts
packages/routing/src/interactions/controlDrag/controlDragInput.ts
packages/routing/src/interactions/controlDrag/editRun.ts
packages/routing/src/interactions/controlDrag/index.ts
packages/routing/src/interactions/controlDrag/useControlDrags.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/layoutKeys.ts
packages/routing/src/interactions/pointerSession/escapeTakers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 7 findings, files read: 21 -->
