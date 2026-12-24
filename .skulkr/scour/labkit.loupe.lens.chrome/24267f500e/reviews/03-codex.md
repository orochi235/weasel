## Surfaceless overlays display source and view controls that cannot change the lens
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:71 (LensChrome)
- scenario: Open WithoutALab and click Live. The chrome reads its registry from the host, which provides none in this story. The isolated SceneCanvas is a sibling of the chrome and only installs delete and seam actions. The click silently does nothing even though the strip presents an enabled control. The same path affects readout and view toggles in a standalone host.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx, packages/labkit/src/loupe/lens/LensOverlay.stories.tsx
- size: design
- cause: chrome assumes host action registration
- confidence: sure

## The pixel grid can overlay a new patch with the previous patch's lines and tint
- where: packages/labkit/src/loupe/lens/GridCanvas.tsx:29 (answers)
- scenario: With Grid enabled, drag a Pixels reticle across an edge at constant zoom and size. The cell updates its source request, but the grid keeps its previous origin and edge mask and accepts them because factor, size and DPR match. While capture waits for motion to settle, lines and tint can belong to a different patch from the visible pixels.
- evidence: read
- severity: medium
- size: function
- cause: capture identity omits the reticle and conditions
- confidence: sure

## The chrome label can lag behind a reticle that crosses a routed region
- where: packages/labkit/src/loupe/lens/LensChrome.tsx:53 (LensChrome)
- scenario: Drag a Live reticle from plain trial DOM onto a CanvasStack region and stop. During render the router's label reads the old attached cell. LensCell changes the cell's source in a passive effect, and routedSource.update can change it without emitting rerouted. The chrome can keep the old label while the slot shows the new source.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: reticle-driven rerouting skips label notification
- confidence: sure

## Multiple overlays on one surface collide during registration
- where: packages/labkit/src/loupe/lens/LensOverlay.tsx:199 (useLensTile)
- scenario: Mount a host LensOverlay alongside the default lab loupe on one surface. Both register the same tile and painter key, and the surface throws on duplicate painter registration.
- evidence: read
- severity: medium
- size: function
- cause: shared hard-coded tile key
- confidence: sure

## Canceling zoom can leave canceled changes in the undo history
- where: packages/labkit/src/loupe/lens/LensZoom.tsx:84 (LensZoom)
- scenario: Drag a zoom to a new stop, then use a second pointer to change settings on another lens before canceling the first drag. LensZoom records preview and restoration values through its history writer. Once another history edit intervenes, writes.cancel cannot remove the zoom edits. Undo can revisit the canceled factor.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/zoomWrites.ts
- size: design
- cause: preview writes enter shared history before commit
- confidence: likely

## Dragging a seam from the edge of its grab band makes it jump
- where: packages/labkit/src/loupe/lens/compare.ts:163 (seamAction)
- scenario: Grab a seam three pixels to its right and drag it. The preview uses the absolute pointer coordinate so it moves three pixels farther than the pointer displacement. The grab offset should carry through the drag.
- evidence: read
- severity: low
- size: function
- cause: drag ignores initial pointer-to-seam offset
- confidence: sure

## In-page SVG copies lose styles that target their IDs
- where: packages/labkit/src/loupe/lens/cloneSource.ts:113 (stillCopy)
- scenario: Magnify a plain DOM trial with an inline SVG whose internal stylesheet gives a shape its fill via an ID selector. The copy strips the ID and leaves the selector intact, so the shape uses a different fill from the trial.
- evidence: read
- severity: medium
- size: design
- cause: clone removes IDs without preserving their local consumers
- confidence: sure

## Selecting a canvas as the clone root produces a blank magnification
- where: packages/labkit/src/loupe/lens/cloneSource.ts:45 (copyCanvases)
- scenario: Use createCloneSource with a root selector matching the displayed canvas itself, as allowed by its root option. cloneNode copies the element but leaves the canvas buffer blank. Bitmap copying and frame scheduling look exclusively for descendant canvases, so the root pixels never transfer.
- evidence: read
- severity: medium
- size: function
- cause: canvas traversal excludes the root
- confidence: sure

## The under-lens probe can hit chrome instead of the trial region
- where: packages/labkit/src/loupe/lens/Lens.less:45
- scenario: Aim a lens at a CanvasStack region with another lens's chrome covering the reticle point. The beneath rule only disables hit boxes, leaving the chrome pointer-active. The router takes the first element from elementsFromPoint, finds no region around that chrome, and falls back or goes blank even though the stack directly beneath offers the requested source.
- evidence: read
- severity: medium
- size: line
- cause: beneath mode leaves chrome and zoom pointer targets active
- confidence: sure

## Grid eligibility uses the requested DPR instead of the captured pixel density
- where: packages/labkit/src/loupe/lens/LensSlot.tsx:272 (LensSlot)
- scenario: Open WithoutALab on a device where DetailCanvas has two backing pixels per CSS pixel and use the default requested DPR of one. At 8× the eligibility check passes, although each actual captured pixel is magnified 4×. GridCanvas then uses the bitmap's real density to draw a grid below the stated 8× per captured pixel threshold. The reverse mismatch can suppress a usable grid when requested DPR exceeds the source's density.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/GridCanvas.tsx, packages/labkit/src/loupe/lens/LensChrome.tsx
- size: design
- cause: output DPR and captured pixel density are conflated
- confidence: sure

## Files read

packages/labkit/src/loupe/lens/GridCanvas.tsx
packages/labkit/src/loupe/lens/LabLoupe.tsx
packages/labkit/src/loupe/lens/Lens.less
packages/labkit/src/loupe/lens/LensActions.tsx
packages/labkit/src/loupe/lens/LensChrome.tsx
packages/labkit/src/loupe/lens/LensOverlay.stories.tsx
packages/labkit/src/loupe/lens/LensOverlay.tsx
packages/labkit/src/loupe/lens/LensSlot.tsx
packages/labkit/src/loupe/lens/LensZoom.tsx
packages/labkit/src/loupe/lens/ScopeOf.tsx
packages/labkit/src/loupe/lens/cloneSource.ts
packages/labkit/src/loupe/lens/compare.ts

<!-- done: 10 findings, files read: 12 -->
