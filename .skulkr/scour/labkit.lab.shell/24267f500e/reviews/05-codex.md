## Removing one of two titled shells corrupts the document title
- where: packages/labkit/src/lab/LabShell.tsx:52 (LabShell)
- scenario: Mount shell A and then shell B with distinct documentTitle props. Remove A while B stays open → A restores the original document title over B, and removing B later restores A's title even though A is gone.
- evidence: read
- severity: medium
- size: design
- cause: each shell independently saves and restores a shared document property
- confidence: sure

## Wide header action groups clip their own controls
- where: packages/labkit/src/lab/LabShell.less:70 (.lk-shell-header-actions)
- scenario: Supply several ordinary buttons in the header on a narrow mobile viewport → the entire action group can move to a fresh row, but its non-shrinking, non-wrapping box still overflows the clipping header and cuts off buttons at the end.
- evidence: read
- severity: medium
- size: function
- cause: the header wraps its children but treats the entire action group as one fixed-width flex item
- confidence: sure

## A page named /index is marked as the site root
- where: packages/labkit/src/lab/LabSwitcher.tsx:30 (locate)
- scenario: Pass pages with hrefs / and /index to a host that routes /index as its own page. At /index both normalize to the empty document string, so the switcher marks the first entry (/) even though the two rendered links have distinct destinations.
- evidence: read
- severity: low
- size: function
- cause: index normalization strips a literal extensionless route
- confidence: sure

## A lent top buffer can stay portaled into a replaced host container
- where: packages/labkit/src/lab/LentTopBuffer.tsx:38 (LentTopBuffer)
- scenario: Keep a lens active while a surface host replaces its container element, retaining its SurfaceHandle. The lab reads the old container during the render before the new ref is committed. The containerRef callback updates the surface and schedules painting without notifying LentTopBuffer, whose canvas can stay in the detached node until another render.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LentTopBuffer.tsx, packages/labkit/src/surface/useTiledSurface.ts
- size: design
- cause: portal destination is read from mutable state without subscribing to changes
- confidence: sure

## An existing stale-version toast uses a superseded reload callback
- where: packages/labkit/src/lab/StaleNotice.tsx:28 (StaleNotice)
- scenario: A host supplies a reload callback tied to its current preview session. The stale notice opens, then the host changes sessions and passes a new callback. Clicking Reload still calls the old session's callback because the queued action captured it at insertion.
- evidence: read
- severity: low
- size: function
- cause: queued action closes over the old reload prop
- confidence: sure

## Camera limit changes can leave the zoom controls disabled
- where: packages/labkit/src/lab/LabZoom.tsx:111 (LabZoomControls)
- scenario: A trial's Stage takes its maximum zoom from an instrument control. At the old limit, raise that setting without changing the stored view. The camera's stable object updates its bounds ref, but the header subscribes to camera identity and numeric zoom, neither of which changes. Zoom in stays disabled in the header and in the action until another render refreshes the cached eligibility.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabZoom.tsx, packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: control eligibility depends on camera bounds that have no reactive subscription
- confidence: sure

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

<!-- done: 6 findings, files read: 21 -->
