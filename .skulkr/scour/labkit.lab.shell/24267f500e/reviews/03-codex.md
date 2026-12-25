## Zoom availability can stay stale after the focused camera's limits change
- where: packages/labkit/src/lab/LabZoom.tsx:111 (LabZoomControls)
- scenario: A controlled 2D camera at 4× has its maximum raised from 4× to 8× while its view stays put. CameraInput keeps the camera object stable and commits the new bounds through a ref. LabZoom subscribes to camera identity and the scalar zoom, both unchanged, and even a render during the prop update reads the previous bounds. Zoom In can stay disabled until an unrelated update, although the camera now allows it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabZoom.tsx, packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: camera range changes are missing from the subscribed snapshot
- confidence: sure

## The zoom action's default invocation ignores the upper limit
- where: packages/labkit/src/lab/LabZoom.tsx:131 (LabZoomControls)
- scenario: Trigger the registered lab.zoom action without parameters when the camera is already at maximum zoom. The action reports itself enabled, even though the inherited invoker treats this call as Zoom In and the explicit Zoom In variant is disabled in the same state.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabZoom.tsx
- size: line
- cause: the enabled predicate and invoker use different default kinds
- confidence: sure

## A fixed-zoom trial still offers an actual-size reset
- where: packages/labkit/src/lab/LabZoom.tsx:116 (LabZoomControls)
- scenario: Focus a scene camera with zoom disabled and a fitted view at 2×. The readout enables a control labeled as resetting to actual size, and the reset variant is enabled too. The scene camera preserves both scales, so both reset paths leave the view at 2× every time.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabZoom.tsx
- size: function
- cause: reset availability ignores the camera range
- confidence: sure

## A queued stale-page notice retains a replaced reload callback
- where: packages/labkit/src/lab/StaleNotice.tsx:28 (StaleNotice)
- scenario: A host supplies a reload callback, receives a stale event, and then replaces the callback while the notice stays open. Clicking Reload executes the old callback captured in the queue, potentially routing or saving through the previous host state. It should use the current callback.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/StaleNotice.tsx
- size: function
- cause: the sticky toast captures the callback at enqueue time
- confidence: sure

## Removing one of two shells can restore the wrong document title
- where: packages/labkit/src/lab/LabShell.tsx:50 (LabShell)
- scenario: Mount shell A with documentTitle A, then shell B with documentTitle B. Remove A while B remains mounted. A restores the original title over B, then removing B restores A after both shells are gone. The mounted B should retain ownership until it leaves, and the original title should then return.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabShell.tsx
- size: design
- cause: independent effects assume last-in-first-out teardown
- confidence: sure

## A wide header action group is clipped even on its own row
- where: packages/labkit/src/lab/LabShell.less:70 (header actions layout)
- scenario: Render several ordinary header buttons in a shell narrow enough that their total width exceeds the available width. The outer header moves the group to its own row, but the nonshrinking group does not wrap internally and the header clips its rightmost actions. The buttons should remain visible and reachable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabShell.less
- size: line
- cause: header action group is a nonwrapping, nonshrinking flex item
- confidence: sure

## A shell without a height container uses the small viewport height
- where: packages/labkit/src/lab/LabShell.less:10 (shell height)
- scenario: Open a standalone shell on a mobile browser and collapse its browser chrome by scrolling the host page. With no eligible block-size query container, 100cqb falls back to the small viewport height and overrides 100dvh, leaving unused space below the shell while the visible viewport is larger.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.less
- size: design
- cause: container units have a valid small-viewport fallback
- confidence: sure

## Switcher matching and link navigation disagree under a document base URL
- where: packages/labkit/src/lab/LabSwitcher.tsx:76 (currentPage)
- scenario: On /labs/stats, a host sets a base href of /registry/ and gives the switcher the relative entry ./stats.html. The matcher resolves it under /labs/ and marks it current, but the rendered link opens /registry/stats because anchors honor the document base. The selection should describe the actual link destination.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabSwitcher.tsx
- size: function
- cause: matching resolves relative links against location instead of the document base
- confidence: sure

## A relative explicit path is resolved from the origin root
- where: packages/labkit/src/lab/LabSwitcher.tsx:69 (currentPage)
- scenario: A host at /app/ uses the switcher's path override #/dev/tools with entries /app/ and /app/#/dev/tools. The override is interpreted as /#/dev/tools, so neither entry is marked. A hash-only override should refer to the current document, just as the corresponding link does.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabSwitcher.tsx
- size: line
- cause: relative path overrides are resolved against location.origin
- confidence: likely

## Files read
packages/labkit/src/lab/LabPalette.tsx
packages/labkit/src/lab/LabPanes.tsx
packages/labkit/src/lab/LabProviders.tsx
packages/labkit/src/lab/LabRoot.tsx
packages/labkit/src/lab/LabRuntimeContexts.tsx
packages/labkit/src/lab/LabShell.less
packages/labkit/src/lab/LabShell.stories.tsx
packages/labkit/src/lab/LabShell.tsx
packages/labkit/src/lab/LabShortcutSheet.tsx
packages/labkit/src/lab/LabSurface.tsx
packages/labkit/src/lab/LabSwitcher.less
packages/labkit/src/lab/LabSwitcher.tsx
packages/labkit/src/lab/LabZoom.tsx
packages/labkit/src/lab/LentTopBuffer.tsx
packages/labkit/src/lab/PresentedTransport.tsx
packages/labkit/src/lab/StaleNotice.tsx
packages/labkit/src/lab/TileGrip.stories.tsx
packages/labkit/src/lab/TileGrip.tsx
packages/labkit/src/lab/TrialWorkspace.tsx
packages/labkit/src/lab/TriallessPage.tsx
packages/labkit/src/lab/UnreadableRecords.tsx

<!-- done: 9 findings, files read: 21 -->
