## Header actions are clipped when the action group exceeds the header width
- where: packages/labkit/src/lab/LabShell.less:70 (.lk-shell-header-actions)
- scenario: Put several ordinary buttons in the documented header slot and open the shell on a narrow phone. The outer header wraps the actions as a single item, but that item cannot shrink or wrap its children. The header clips the trailing buttons even on their own row, leaving controls out of reach.
- evidence: read
- severity: medium
- size: line
- cause: nonwrapping fixed-size action group inside a clipping header
- confidence: sure

## Overlapping shells can restore the title of a shell that has already unmounted
- where: packages/labkit/src/lab/LabShell.tsx:52 (LabShell)
- scenario: Mount shell A with a document title, then shell B with another title, then remove A while keeping B mounted. A restores the original title over B, and removing B later restores A's departed title. B should retain its title until it leaves, after which the original should return.
- evidence: read
- severity: low
- size: design
- cause: independent effects restore captured global state out of order
- confidence: sure

## A parameterless zoom trigger reports success at the upper limit
- where: packages/labkit/src/lab/LabZoom.tsx:131 (LabZoomControls)
- scenario: At maximum zoom, call the registered `lab.zoom` action without parameters through the action registry. Core's parameterless invocation means zoom in, but the lab's enablement treats it as an unrestricted variant and the registry reports success while the camera clamps it back. The explicit zoom-in variant and the header button already reject this step.
- evidence: read
- severity: low
- size: function
- cause: action enablement and invocation use different defaults
- confidence: sure

## A relative switcher link can open a different document from the one used to mark it current
- where: packages/labkit/src/lab/LabSwitcher.tsx:75 (currentPage)
- scenario: On /app/stats with a document base of /reports/, pass pages with hrefs ./stats and ./summary. The switcher marks ./stats current by resolving against /app/stats, but the browser opens /reports/stats for that same link. Resolve relative links with the same base used by the rendered anchor when reading the live location.
- evidence: read
- severity: low
- size: function
- cause: URL matching ignores the document base URL
- confidence: sure

## A switcher stays on the previous page after a router pushes a new hash
- where: packages/labkit/src/lab/LabSwitcher.tsx:151 (onNavigate)
- scenario: Keep a LabShell mounted while a client router calls history.pushState to move from #/dev/tools to #/dev/registry. Neither subscribed event fires for pushState, so the open page marker stays on Tools until another render or navigation. It should track the new route while the shell stays mounted.
- evidence: read
- severity: medium
- size: design
- cause: same-document location subscription only covers native navigation events
- confidence: sure

## A lent top buffer can miss the host container when it attaches later
- where: packages/labkit/src/lab/LentTopBuffer.tsx:38 (LentTopBuffer)
- scenario: A host supplies its surface context and mounts a lab in a stable subtree while waiting to attach a separate surface container. A lens claims top while getContainer still returns null. When the host later attaches its container, the surface handle schedules a frame but sends no container notification to the lab. With the subtree otherwise idle, the portal stays absent and the lens has no canvas.
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/useTiledSurface.ts
- size: design
- cause: reading mutable container identity with no subscription
- confidence: sure

## An open stale notice keeps calling the reload callback from when it was queued
- where: packages/labkit/src/lab/StaleNotice.tsx:28 (StaleNotice)
- scenario: Mount StaleNotice with a custom reload handler that captures the current document, let a stale event display the toast, and change the handler prop as the host switches documents. Clicking Reload still calls the old handler against the previous document. The new listener updates only future notices.
- evidence: read
- severity: low
- size: function
- cause: queue action captures a superseded prop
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

<!-- done: 7 findings, files read: 21 -->
