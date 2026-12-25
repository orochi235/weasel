## Switching paths through the mode machine carries anchor selection to the new path
- where: packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)
- scenario: In WeaselDraw, select anchors on path A, then open path B through useCanvasModes, which calls enterModeOn directly. The host reports B as open while selectedAnchors still returns A's indices. Anchor highlights and commands on B should start with an empty selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection ownership is reconciled only by setEditingId
- confidence: sure

## A refused mode entry discards the previous path's selection
- where: packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)
- scenario: Select anchors on A, leave path edit, then enter a strict mode. Call setEditingId(B) while strict mode is active. enterModeOn returns without changing the mode, but the host has already cleared A's anchors and assigned ownership to B. A refused open should preserve the host state.
- evidence: read
- severity: low
- fix: packages/path-tools/src/host/createMachinePathEditHost.ts
- size: design
- cause: requested target treated as accepted before machine transition
- confidence: sure

## Creating a host calls the target getter outside its documented mode
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Create a host in normal mode with a custom target whose getter reads the path-edit mode's active session. The host invokes that getter during construction even though the target contract promises to call it only in path-edit mode. A getter that requires that session throws before the host can open a path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial owner bypasses the mode guard
- confidence: sure

## An editability change can leave subscribers showing a path that closed
- where: packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)
- scenario: Mount in normal mode. Open A between renders and let a pathEdit subscriber cache A from the mode notification. Then rerender with editable rejecting A. The hook compares null to the null saved on the previous render and skips notification, so the subscriber can keep showing A. The comparison needs to account for the open path reported between renders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editability check compares against a render sample that misses mode events
- confidence: sure

## Files read

packages/path-tools/src/handleSnap/handleSnap.ts
packages/path-tools/src/host/createMachinePathEditHost.ts
packages/path-tools/src/host/createPathEditHost.ts
packages/path-tools/src/host/usePathEditMode.ts
packages/path-tools/src/icons.gen.ts
packages/path-tools/src/icons.table.ts
packages/path-tools/src/index.ts
packages/path-tools/src/kitSettings.ts

<!-- done: 4 findings, files read: 8 -->
