## Reserved-key checks miss the Space alias
- where: packages/routing/src/interactions/browserReservedKeys.ts:99 (keysOf)
- scenario: A macOS binding names `key: 'Space'` with `mods: { mod: true }` → the gesture matcher treats it as a space but the reserved-key check compares 'space' with ' ' and misses Spotlight.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/browserReservedKeys.ts
- size: line
- cause: missing event-key normalization
- confidence: sure

## A carry can drop on a target that its leave callback just covered
- where: packages/routing/src/interactions/carry/carry.ts:140 (step)
- scenario: Release from surface A over B. A's leave handler synchronously shows an overlay over B while B remains registered → B gets enter and drop even though the release point is now occluded.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/carry/carry.ts
- size: line
- cause: stale hit test across callback
- confidence: sure

## Release placement runs after the control edit has closed
- where: packages/routing/src/interactions/controlDrag/editRun.ts:47 (editRun)
- scenario: A control supplies an over callback that closes the edit and clears its drag state. A release with a new point then calls place against the cleared state, even though the edit has already closed and cannot take that placement.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/controlDrag/editRun.ts
- size: line
- cause: open check skips fallback placement
- confidence: sure

## A failing handle drag start leaves the pointer session active
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:244 (useHandleDrag)
- scenario: A handle's onStart initializes edit state and throws before it finishes. The pointer is already captured and the session remains active, so subsequent movement and release call onMove and onEnd with a partly initialized edit. The session should cancel when initialization fails.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/handleDrag/handleDrag.ts
- size: function
- cause: start callback outside session cleanup
- confidence: sure

## A completed sweep enters segments crossed after a missed release
- where: packages/routing/src/interactions/sweep/sweep.ts:205 (createSweepDrag)
- scenario: Start a SegmentedBar sweep, release where the page misses the up event, then move back over a different segment with no buttons held. The control drag reports a missed commit at the returning move, and the sweep toggles segments along that synthetic final leg. It should commit the segments already reached while held.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/sweep/sweep.ts
- size: line
- cause: missed release treated as observed travel
- confidence: sure

## Sweep press lookup follows the wrong ancestors for closed shadow slots
- where: packages/routing/src/interactions/sweep/sweep.ts:93 (itemOf)
- scenario: A sweep surface inside a closed shadow root has a keyed item wrapping a slot, and the user presses the slotted button. Composed containment recognizes the button, then the walk follows its light-DOM parent because assignedSlot is hidden. The keyed wrapper never gets a chance to match, and a keyed host or ancestor outside the surface can match instead.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/elementAt.ts, packages/routing/src/interactions/sweep/sweep.ts
- size: function
- cause: containment and traversal use different slot resolution
- confidence: sure

## A missed-release policy that throws strands the pointer session
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:178 (onMove)
- scenario: A session's missedRelease callback consults the drag's state and throws after the pointer returns with buttons cleared. The session remains in OPEN and keeps all listeners, so the next no-button move calls the throwing callback again. Recovery should close the session even if selecting its ending fails.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/pointerSession/pointerSession.ts
- size: function
- cause: recovery decision precedes teardown without exception handling
- confidence: sure

## A sibling window capture listener can act on a consumed Escape
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:25 (offerEscape)
- scenario: Open a drag, then register an overlay's Escape listener on the same window capture target. Press Escape. The drag takes the key and cancels, but stopPropagation leaves the later listener on that window eligible, so the overlay can close on the same press.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/pointerSession/escapeTakers.ts
- size: line
- cause: propagation stop permits same-target listeners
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

<!-- done: 8 findings, files read: 21 -->
