## A floating panel can extend past the left edge of a narrow workspace
- where: packages/labkit/src/lab/Workspace.less:55 (.lk-panel-tile--floating)
- scenario: Undock a panel in a 240px-wide workspace. The right-aligned panel keeps its 260px width even before the workspace insets are subtracted, so controls at its left can sit outside the workspace. Its width should be bounded by the space between the insets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed width without a maximum
- confidence: sure

## A trial id can collide with an undocked tile panel's id
- where: packages/labkit/src/lab/Workspace.tsx:114 (Workspace)
- scenario: Supply a trial with id `lk-panel-tools` and add a tile panel with key `tools`. Both become one windease node id, and the later panel position overwrites the trial's content entry in the chrome map with undefined. The trial and panel should retain independent identities.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/workspaceStore.ts, packages/labkit/src/lab/tileChrome.tsx
- size: design
- cause: shared caller and internal id namespace
- confidence: sure

## Overflow introduced after initial layout can go unreported
- where: packages/labkit/src/lab/fitCheck.ts:128 (useLabFitWarning)
- scenario: Let a fixed-size lab settle, then mount an oversized child in its body. The body's scroll dimensions grow while all four observed border or content boxes retain their extents. No resize callback schedules another check, so the lab can scroll indefinitely without the promised warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observing box sizes only
- confidence: sure

## Appending a row to a built-in menu can change its documented value path
- where: packages/labkit/src/lab/labMenus.ts:95 (merged)
- scenario: Add a boolean leaf keyed `theme` to a declared View menu and supply `values['view.theme']`. The built-in Theme submenu takes that key, so the merge renames the boolean to `theme~1`. The row ignores the supplied value and emits `view.theme~1` on change. The caller's leaf should retain its dotted path even when its key overlaps a built-in row.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabMenuBar.tsx
- size: function
- cause: merged schema keys also serve as value paths
- confidence: sure

## Sharing one claim value makes an earlier release remove a live claim
- where: packages/labkit/src/lab/keyClaims.ts:22 (createKeyClaims)
- scenario: Call `claim(target)` twice with the same target and release the first claim. The target disappears from `all` and `useClaimed` can turn false while the second claim is still active. Each claim should remain in force until its own release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one set entry serves all claims for a value
- confidence: sure

## An ambient installation that fails midway leaves earlier actions registered
- where: packages/labkit/src/lab/labAmbient.ts:56 (useLabAmbient)
- scenario: Install one valid action followed by one with an empty id under an error boundary inside the lab. The registry registers the first and throws on the second. The effect has no cleanup to return, so recovering the child under the still-mounted lab leaves the first action registered without its ambient contribution.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial registrations are never rolled back
- confidence: sure

## A presented lab can display an unreadable-record notice and Discard button
- where: packages/labkit/src/lab/UnreadableRecords.tsx:18 (Rows)
- scenario: Reopen a stored presentation whose older snapshot can no longer deserialize. The notice and button render before the lab body, outside the content the presentation stylesheet hides. They take up space above the seed trial even though the presentation is documented to open without lab chrome.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabPage.tsx, packages/labkit/src/lab/presentation.less
- size: line
- cause: unreadable-record UI sits outside the presentation hide rules
- confidence: sure

## A long host page can trigger a fit warning for a lab that causes no page scroll
- where: packages/labkit/src/lab/fitCheck.ts:102 (explainLabScroll)
- scenario: Embed a 400px-wide lab in a 1000px-wide vertically scrolling page. A visible-overflow decoration sticks 20px out of the lab's right edge but remains inside the viewport. The document's vertical scroll makes the initial check pass, then the decoration is reported as causing page scroll on x. The document warning should require overflow contributed by the lab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document overflow and candidate overflow are measured against different bounds and axes
- confidence: sure

## A custom loupe preset can silently displace an unrelated chrome contribution
- where: packages/labkit/src/lab/labChromeAll.ts:70 (withLoupe)
- scenario: Mount a custom loupe preset with id `inspect` alongside a footer contribution with id `inspect`. The footer is removed before chrome collision validation sees it, and production gives no error. The promised shared-id collision check should reject the conflicting declarations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preset id is filtered before collision validation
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
