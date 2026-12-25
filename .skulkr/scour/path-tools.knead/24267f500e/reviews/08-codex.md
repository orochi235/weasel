## An external machine target change carries anchor selection to a different path
- where: packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)
- scenario: Open path A, select anchor 2, then use the exposed machine to exit and enter path edit on B. The mode subscription reports B, but selectedAnchors still returns index 2 from A, so a selection-scoped edit can operate on the wrong anchor. Opening B through setEditingId clears that selection.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: selection ownership only updated on host-driven opens
- confidence: sure

## A blocked path open discards the previous path's selection
- where: packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)
- scenario: Select anchors on A, leave path edit, then enter a strict mode. Request B through the machine-backed host. enterModeOn preserves the strict mode by returning without opening B, but the host has already cleared A's selection. Reopening A after the strict mode closes loses the selection even though B never opened.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/host/createMachinePathEditHost.ts
- size: function
- cause: selection changes before knowing whether the target opened
- confidence: sure

## Constructing a host reads the mode target outside its declared mode
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Construct the host while a custom mode registry is in normal mode and supply a target reader that throws unless the registry is in path edit, as its documented precondition permits. The eager owner initialization calls get immediately and construction throws. The host should wait until path edit is active to read that target.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unguarded initial target read
- confidence: sure

## A render after opening a path repeats the change notification
- where: packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)
- scenario: Mount in normal mode, subscribe to pathEdit, open A with setEditingId, then rerender with identical props. The mode registry already notified the subscriber on open. The layout effect still compares A to the null from the previous render and emits again, even though editable and the open path have not changed since the first notification.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: comparison baseline updated only in layout effects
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
