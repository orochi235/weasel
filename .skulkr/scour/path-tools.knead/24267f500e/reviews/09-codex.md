## Machine-driven retargeting carries anchor indices to a different path
- where: packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)
- scenario: Open path A and select anchor 2 through the host, then retarget the exposed machine to path B with enterModeOn. The host reports B as open and still returns A's anchor 2 selection. Anchor commands can act on B's anchor 2 without it ever having been selected.
- evidence: read
- severity: medium
- size: function
- cause: selection ownership only follows host-driven retargeting
- confidence: sure

## A refused retarget clears the selection of the still-open path
- where: packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)
- scenario: Configure path edit as a strict mode, open A, select an anchor, and request B through the machine-backed host. enterModeOn silently leaves strict mode on A. The host nevertheless clears A's anchor selection and records B as its owner.
- evidence: read
- severity: medium
- size: function
- cause: selection ownership changes before the target accepts the request
- confidence: sure

## Host construction reads the mode target outside its documented valid mode
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Supply a mode reader initially in normal mode and a target getter that accesses the active path-edit session, as permitted by its documented call contract. Construction calls the getter before entering path edit, so it can throw on the absent session.
- evidence: read
- severity: low
- size: line
- cause: unguarded initial target read
- confidence: sure

## An editability change can leave subscribers unaware that a path closed
- where: packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)
- scenario: Mount with no open path, then call pathEdit.setEditingId('a') while editable permits A. A subscriber sees A open. If the hook's next render makes A ineligible before any intervening hook render, the layout effect sees null and compares it with null from mount, so it skips the close notification. A canvas or panel watching the store misses the change.
- evidence: read
- severity: medium
- size: function
- cause: comparison baseline omits imperative path changes
- confidence: sure

## Closing a strict path-edit mode through the host silently does nothing
- where: packages/path-tools/src/host/createMachinePathEditHost.ts:21 (createMachinePathEditHost)
- scenario: Use a strict custom mode as the configured path-edit mode and start on A through usePathEditMode. Calling pathEdit.setEditingId(null) invokes exitMode, which only closes soft modes. A remains open despite the host's close contract. The API needs either a defined strict-mode close outcome or a restriction on which modes can back this host.
- evidence: read
- severity: medium
- size: design
- cause: soft-only exit behind a mode-independent close contract
- confidence: sure

## The package overview points Drape users to a subpath that lacks its factory
- where: packages/path-tools/src/index.ts:4 (package documentation)
- scenario: Follow the overview's direction that presets are on @weasel-js/path-tools/presets and import the named createDrapePreset to opt into Drape. That import fails because the presets subpath exports no Drape factory. The factory is exported by the package root.
- evidence: read
- severity: low
- size: line
- cause: omitted import location for the Drape factory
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

<!-- done: 6 findings, files read: 8 -->
