## Machine-driven target changes keep the previous path's anchor selection
- where: packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)
- scenario: Open path A using the machine-backed host and select anchor 2. Use the exposed machine to exit and enter path-edit on B via enterModeOn. The host reports B as open but still reports anchor 2 as selected, so the fillet controls can operate on B's anchor 2 without a selection on B.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: selection ownership updates only through the host setter
- confidence: sure

## A strict mode can block retargeting after the host has cleared the selection
- where: packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)
- scenario: Supply a strict path-edit definition through usePathEditMode, start on A and select an anchor. Set the editing id to B. enterModeOn returns without changing the strict mode or target, but the host clears A's selection and records B as its owner. A blocked switch should preserve A's selection.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/host/createMachinePathEditHost.ts
- size: design
- cause: selection changes assume the target accepted the request
- confidence: sure

## Host construction reads the target outside its documented mode
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Create a host while its registry is in normal mode and supply a target getter that reads the active path-edit session. The target contract permits the getter to assume that session exists, but construction calls it immediately and can throw before the first path is opened.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: initial ownership bypasses the mode guard
- confidence: sure

## An editability change can close a path without notifying subscribers
- where: packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)
- scenario: Mount with no open path. Open A with pathEdit.setEditingId in an event that does not rerender the hook owner, so subscribers hear A while the layout effect still remembers null. Then rerender the owner with an editable predicate rejecting A. editingId returns null, but the effect compares it with the original null and skips the notification that the canvas dependency registry and other subscribers rely on.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: notification baseline tracks renders but misses mode transitions
- confidence: sure

## Snap guides stop short of a handle extended during the drag
- where: packages/path-tools/src/handleSnap/handleSnap.ts:50 (handleSnapSource)
- scenario: Press a handle 20 units from its anchor and drag it out to 80 units along the 45-degree step. The snapped handle preserves its new length, but the guide extends only 25 units toward it. The guide should reach the snapped handle and extend beyond it as described by LINE_OVERSHOOT.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap
- size: design
- cause: guide length uses press distance instead of current handle distance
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
