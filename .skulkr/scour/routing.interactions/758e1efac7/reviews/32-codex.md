## A leave callback can redirect the carry onto an obscured surface
- where: packages/routing/src/interactions/carry/carry.ts:140 (startCarry)
- scenario: Surface A's leave callback opens an overlay covering surface B as the pointer crosses from A to B. B remains registered, so the carry still enters B using the pre-callback hit and can drop on it if this crossing occurs on pointerup. The overlay should block B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hit testing is refreshed only on deregistration
- confidence: sure

## A detached control dispatcher can orphan its replacement
- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:163 (createControlDragInput)
- scenario: Replace the root while two pointer runs are active. The first old run's cancel callback starts a control drag on the new root. When the final old run ends, its idle callback clears the new attachment. A subsequent root unmount cannot cancel that new run through listenOn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle callback clears the shared attachment without checking ownership
- confidence: likely

## A missed release commits a handle drag at a later pointer position
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:233 (useHandleDrag)
- scenario: Release outside the document without a delivered pointerup, then return over the page with no buttons held. The session defaults to ending on that move, and the hook reports its coordinates as where the handle was let go. The release point is unknown and the hook should cancel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default missed-release policy supplies a later move as a release
- confidence: sure

## Reserved-key detection misses aliases the matcher accepts
- where: packages/routing/src/interactions/browserReservedKeys.ts:79 (lower)
- scenario: An object KeySpec names 'Esc' with mod and shift on Windows. The key matcher normalizes it to Escape, but the reserved-chord check looks for 'esc' in the table and misses Ctrl+Shift+Escape. The same mismatch occurs for 'Space' with mod on macOS.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lowercasing without key-name normalization
- confidence: sure

## A segmented sweep changes segments under a pointer that is no longer held
- where: packages/routing/src/interactions/sweep/sweep.ts:205 (createSweepDrag)
- scenario: Sweep across a SegmentedBar, release where the document misses pointerup, then return across another segment with no buttons held. The control run receives a commit with reason 'missed' and sweeps all the way to the reentry point, changing segments crossed after the button came up. It should commit only the sweep already made.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missed release coordinates are processed as held travel
- confidence: sure

## A sweep can select an ancestor outside a closed-shadow surface
- where: packages/routing/src/interactions/sweep/sweep.ts:93 (itemOf)
- scenario: Put a slot inside the sweep surface in a closed shadow root, and press a slotted child that keyOf does not recognize. containsComposed admits the child via the slot, but flatParentOf then skips the closed slot and walks to the host. If keyOf recognizes the host, the sweep enters it even though the host is outside the surface.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/elementAt.ts
- size: function
- cause: containment and ancestor traversal disagree for closed slots
- confidence: sure

## A threshold drag can invoke its cancel callback twice when startup fails
- where: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:73 (startThresholdDrag)
- scenario: On the threshold-crossing move, onStart cancels the drag because its model is no longer editable, and then throws while unwinding its own setup. The cancel already called onCancel, but the catch sees an inactive session and calls onCancel again. Cleanup should run once.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inactive session conflates prior cancel and release-time activation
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
