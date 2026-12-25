## Changing the mode machine's target carries anchor selection to another path
- where: packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)
- scenario: Open path A, select anchor 2, and call enterModeOn on the exposed machine to switch to path B. The host reads B from the machine, but selectedAnchors still returns A's index 2. Anchor edits can then act on B's anchor 2 without the user selecting it. Selection should reset when the machine moves to a different path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection ownership is reconciled only by setEditingId
- confidence: sure

## A refused retarget clears the current path's anchor selection
- where: packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)
- scenario: Configure path-edit as a strict mode using the hook's custom definitions, open A, and select an anchor. Calling setEditingId('B') clears the selection before enterModeOn silently refuses to leave the strict mode. A stays open and should keep its selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection is cleared before confirming a target change
- confidence: sure

## Target-backed host options accept an exit mode they never use
- where: packages/path-tools/src/host/createPathEditHost.ts:53 (PathEditHostOptions)
- scenario: A caller supplies a machine target and exitMode: 'inspect'. The type accepts the documented exit destination, but closing uses target.close exclusively and never uses the supplied exitMode. The target-backed variant should reject exitMode so the caller configures the destination through its target.
- evidence: read
- severity: low
- fix:
- size: design
- cause: registry-only option is declared on both variants
- confidence: sure

## Constructing a host reads the mode target outside path-edit mode
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Construct a target-backed host while its registry is in normal mode. A custom target getter that requires an active path-edit transaction can throw during construction, even though the interface promises to read it only while the registry is in path-edit mode. The host should start closed without calling the getter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial owner lookup bypasses the mode check
- confidence: sure

## A later render repeats an already delivered path-open notification
- where: packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)
- scenario: Mount with no open path and subscribe to pathEdit. Open A through the host, then rerender with the same options. The registry already notified the subscriber when A opened, but the layout effect still compares A with the null recorded on the previous render and notifies it again, even though neither the target nor its editability changed on this render.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render-only comparison misses notifications delivered between renders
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

<!-- done: 5 findings, files read: 8 -->
