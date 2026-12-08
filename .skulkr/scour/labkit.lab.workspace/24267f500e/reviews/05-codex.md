## Releasing one of two identical key claims removes both
- where: packages/labkit/src/lab/keyClaims.ts:22 (createKeyClaims)
- scenario: Two callers each claim the same value and the first unmounts. Its cleanup deletes the only set entry, so the actions disappear while the second caller still holds its claim.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared set entry without per-claim ownership
- confidence: sure

## Floating settings panels can extend outside a narrow workspace
- where: packages/labkit/src/lab/Workspace.less:55 (.lk-panel-tile--floating)
- scenario: Open a floating settings panel in a 220px embedded workspace. The right-aligned panel remains 260px wide plus any border contribution and extends beyond the left edge instead of fitting within the inset floating layer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed width without a container-relative maximum
- confidence: sure

## A workspace tile ID can collide with its grid or a panel
- where: packages/labkit/src/lab/Workspace.tsx:114 (Workspace)
- scenario: Give a child the ID lk-panel-settings, then open a tile panel with key settings. Both resolve to the same node ID, so tile sync and the chrome lookup cannot represent the child and panel separately. A child ID of lk-workspace likewise aliases the grid's own ID.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/workspaceStore.ts, packages/labkit/src/lab/tileChrome.tsx
- size: design
- cause: caller and internal IDs share a namespace
- confidence: sure

## A built-in menu row can silently change a caller's preference path
- where: packages/labkit/src/lab/labMenus.ts:95 (merged)
- scenario: Add a boolean row keyed zoom to the declared View menu with values['view.zoom'] set to true. With the normal zoom controls enabled, the built-in zoom section takes that key and mergeMenuDefs moves the boolean to view.zoom~1. The row reads its default and clicks send a different path than the caller supplied. Toggling the lab's zoom option also changes the preference's path at runtime.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx
- size: design
- cause: collision renaming changes public preference paths
- confidence: sure

## Lab menus lose conditions declared on their schema root
- where: packages/labkit/src/lab/labMenus.ts:105 (labMenuBar)
- scenario: Pass a menus schema whose root has enableIf controlling a custom menu's actions. labMenuBar copies only children into a new root, so those actions ignore the root condition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rebuilding the schema root drops its options
- confidence: likely

## The fit warning misses overflow added after a fixed-size lab settles
- where: packages/labkit/src/lab/fitCheck.ts:128 (useLabFitWarning)
- scenario: A fixed-height lab starts out fitting, then a lazy panel or image finishes loading and adds persistent shell-body scroll. The four observed elements retain their box sizes, so no new resize callback schedules the check and the warning never appears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observing box sizes as a proxy for scroll extent
- confidence: sure

## The loupe warning cache grows with every custom preset ID
- where: packages/labkit/src/lab/labChromeAll.ts:54 (warnDropped)
- scenario: A development app previews custom presets identified by document ID and includes the corresponding legacy contribution. Each distinct ID gets retained for the whole module lifetime, including after its lab unmounts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## The header prop documentation incorrectly says it hides trialless children
- where: packages/labkit/src/lab/labProps.ts:101 (LabBaseProps.header)
- scenario: Embed a lab without instruments and set header to false. Its children still render in TriallessPage, although the header prop documentation says they go away.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header documentation omits the trialless case
- confidence: sure

## An undo-only history adds a dead snapshot key to the shortcut sheet
- where: packages/labkit/src/lab/labChords.ts:87 (useLabChordActions)
- scenario: Mount a trialless lab whose children hand it a history with useTrialHistory. That history can only answer undo and redo, but its claim registers all three actions and the shortcut sheet lists Save snapshot on Mod+S. The same registration survives when all trials suppress the snapshot contribution.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/trialless.ts, packages/labkit/src/trial/TrialChrome.tsx
- size: design
- cause: claims track targets without tracking which chords they support
- confidence: sure

## Files read

packages/labkit/src/lab/UnreadableRecords.tsx
packages/labkit/src/lab/Workspace.less
packages/labkit/src/lab/Workspace.stories.less
packages/labkit/src/lab/Workspace.stories.tsx
packages/labkit/src/lab/Workspace.tsx
packages/labkit/src/lab/bare.ts
packages/labkit/src/lab/fitCheck.ts
packages/labkit/src/lab/index.ts
packages/labkit/src/lab/keyClaims.ts
packages/labkit/src/lab/labAmbient.ts
packages/labkit/src/lab/labBody.ts
packages/labkit/src/lab/labChords.ts
packages/labkit/src/lab/labChromeAll.ts
packages/labkit/src/lab/labContextMenus.ts
packages/labkit/src/lab/labMenus.ts
packages/labkit/src/lab/labModes.ts
packages/labkit/src/lab/labProps.ts
packages/labkit/src/lab/nebula.ts

<!-- done: 9 findings, files read: 18 -->
