## Releasing one of two identical claims clears both
- where: packages/labkit/src/lab/keyClaims.ts:19 (createKeyClaims)
- scenario: Two mounted users each call claim with the same target object. Unmounting either removes the target and may unregister the shared key actions while the other user still holds its claim.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/keyClaims.ts
- size: function
- cause: set membership conflates independent claim lifetimes
- confidence: sure

## A tile panel can take a caller's trial ID
- where: packages/labkit/src/lab/Workspace.tsx:114 (Workspace)
- scenario: A workspace has a tile with the explicit ID `lk-panel-settings`. Opening a settings panel with key `settings` gives both entries the same node ID. The grid cannot represent both and the chrome lookup also loses the tile's content.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/Workspace.tsx, packages/labkit/src/lab/workspaceStore.ts, packages/labkit/src/lab/tileChrome.tsx
- size: design
- cause: caller IDs share the panel node namespace
- confidence: sure

## A floating panel overflows the workspace on a narrow embed
- where: packages/labkit/src/lab/Workspace.less:55 (.lk-panel-tile--floating)
- scenario: A 240px-wide workspace opens a floating sidebar. Its right-aligned 260px panel extends past the left edge even before accounting for the layer's inset, clipping sidebar content when the lab clips overflow.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/Workspace.less
- size: line
- cause: fixed panel width without a container-relative maximum
- confidence: sure

## A declared setting loses its value path when its menu key collides
- where: packages/labkit/src/lab/labMenus.ts:95 (merged)
- scenario: A caller adds a boolean named `zoom` to its declared View menu and supplies `values['view.zoom']`. With built-in zoom enabled, the merge moves the custom row to `view.zoom~1`. The row reads its default and sends edits to `view.zoom~1` instead of the caller's declared path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/labMenus.ts, packages/labkit/src/lab/LabMenuBar.tsx
- size: design
- cause: merge renames keys without preserving declared value paths
- confidence: sure

## The fit warning misses overflow added after the initial measurement
- where: packages/labkit/src/lab/fitCheck.ts:128 (useLabFitWarning)
- scenario: After the initial check, an async trialless body fills with content that makes the fixed-size shell body scroll. The observed elements retain their box sizes, so the resize observer never schedules another check and the developer sees no warning.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/fitCheck.ts
- size: function
- cause: only outer box resizing triggers an overflow check
- confidence: sure

## A custom loupe silently removes an unrelated chrome contribution with the same ID
- where: packages/labkit/src/lab/labChromeAll.ts:70 (withLoupe)
- scenario: An app registers a footer item with ID `inspect` and selects an independently supplied loupe preset with the same ID. The footer item disappears in production. The documented shared-namespace collision check should reject the configuration, but the footer is filtered before that check.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labChromeAll.ts
- size: function
- cause: loupe replacement filters every region before collision validation
- confidence: sure

## A failed ambient contribution install can leave earlier actions registered
- where: packages/labkit/src/lab/labAmbient.ts:56 (useLabAmbient)
- scenario: An overlay under a local error boundary installs actions, and a later action has an invalid ID. Registration throws after the earlier actions were added. The effect never returns its cleanup, so the surviving lab registry keeps actions from the failed overlay.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labAmbient.ts
- size: function
- cause: batch registration has no rollback on failure
- confidence: sure

## The fit diagnostic skips vertical overflow under a box that only clips horizontally
- where: packages/labkit/src/lab/fitCheck.ts:55 (clips)
- scenario: A wrapper inside the shell body sets `overflow-x: clip; overflow-y: visible`. Its own rect fits, but a tall child causes the shell to scroll vertically. The diagnostic prunes the wrapper's entire subtree and issues a generic warning instead of identifying the overflowing child.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/fitCheck.ts
- size: function
- cause: clipping either axis prunes candidates on both axes
- confidence: sure

## The header prop docs imply that a headerless trialless lab drops its body
- where: packages/labkit/src/lab/labProps.ts:101 (LabBaseProps.header)
- scenario: A caller embeds `<Lab header={false}>…</Lab>` without instruments and relies on the statement that children go away with the header. The children still render in the body through TriallessPage, as the separate children prop describes.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labProps.ts
- size: line
- cause: the header documentation omits the trialless exception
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
