## Overlapping shells restore the wrong document title
- where: packages/labkit/src/lab/LabShell.tsx:50 (LabShell)
- scenario: Mount a shell titled A over an original document title, then mount a second shell titled B and unmount A first. A restores the original title while B is still mounted, and removing B leaves A's title behind. B should retain ownership while mounted and the original title should return after both are gone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent snapshots of shared document state
- confidence: sure

## Header actions can be clipped even after the header wraps
- where: packages/labkit/src/lab/LabShell.less:71 (header actions)
- scenario: Open the WithHeaderActions story in a narrow embedded pane whose width is less than both buttons plus the header padding. The actions wrapper moves to its own row as one inflexible item, but its buttons stay in one row and overflow-x clips the last control. The controls should wrap or otherwise remain reachable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapping only the outer flex row
- confidence: sure

## Page highlighting resolves relative links against a different base than navigation
- where: packages/labkit/src/lab/LabSwitcher.tsx:76 (currentPage)
- scenario: Serve /app/stats with a document base of /shared/ and an entry href of stats. The switcher marks Stats because it resolves /app/stats, while clicking the entry opens /shared/stats. The marked entry should reflect the destination the link actually opens.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ignoring the document base URL
- confidence: sure

## Lab zoom can stay disabled after the camera's zoom limit is raised
- where: packages/labkit/src/lab/LabZoom.tsx:103 (LabZoomControls)
- scenario: Reach a Stage camera's maxZoom of 2, then change that Stage's maxZoom to 4 from state inside the instrument without moving the camera. The same camera and stored view remain published, and LabZoom samples zoomRange only during its own renders. The button and its action can still refuse the next zoom-in even though the Stage now accepts it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: camera limit changes are absent from the subscribed snapshot
- confidence: sure

## A lent top buffer misses a host container that attaches later
- where: packages/labkit/src/lab/LentTopBuffer.tsx:38 (LentTopBuffer)
- scenario: Mount a lab and a lens inside a host's SurfaceContext while the host is still waiting to mount its measurement element. LentTopBuffer renders null. When the host later attaches that element through containerRef, the surface schedules painting without notifying LentTopBuffer. If the lab subtree does not rerender, its lenses still have no top canvas. Replacing the host element can similarly leave the portal in the old element.
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/useTiledSurface.ts
- size: design
- cause: nonreactive read of the surface container
- confidence: sure

## A visible stale notice keeps an obsolete reload callback
- where: packages/labkit/src/lab/StaleNotice.tsx:25 (StaleNotice)
- scenario: An embedding app supplies a reload callback for the active page. After the stale event opens the notice, the app changes pages and supplies a new callback while keeping the notice mounted. Pressing Reload still calls the previous page's callback. The button should use the current callback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: queued action captures the callback at event time
- confidence: sure

## The header alignment regression check runs only as a story play
- where: packages/labkit/src/lab/LabShell.stories.tsx:79 (HeaderControlsLineUp)
- scenario: A stylesheet change shifts the Undo control off the other controls' centerline. The only assertion here measures the rendered boxes in a story play, so the repository's regular browser test project has no assertion from this file to catch the mismatch. CLAUDE.md requires checks that depend on layout to run in a browser test file under that project.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/LabShell.browser.test.tsx
- size: function
- cause: browser geometry assertion resides only in the story
- confidence: sure

## The zoom reset stays enabled on a scene camera that disallows zoom
- where: packages/labkit/src/lab/LabZoom.tsx:116 (LabZoomControls)
- scenario: Present a scene whose viewport has zoom set to false. Its camera reports equal minimum and maximum at the current scale, so both step buttons disable, but Actual size stays enabled and Mod+0 is still handled. At a scale of 2 the scene camera rejects the reset to 1, leaving a dead control and consuming the shortcut. The reset should be unavailable when the camera cannot perform it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reset enablement ignores camera limits
- confidence: sure

## A parameterless zoom trigger bypasses the zoom-in availability check
- where: packages/labkit/src/lab/LabZoom.tsx:132 (LabZoomControls)
- scenario: At the camera's upper bound, a caller invokes registry.trigger('lab.zoom') with no parameters, which is the core zoom invoker's documented zoom-in path. The enabled callback accepts it and trigger reports success even though the camera clamps the step back. The explicit zoom-in variant rejects the same step. Away from the bound, passing the also-valid empty object produces no step at all because the base invoker defaults to zoom-in only when the entire parameter object is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: enablement and invocation disagree on the default variant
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

<!-- done: 9 findings, files read: 21 -->
