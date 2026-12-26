## Auto stub rounds a small positive gap down to zero
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:191 (route)
- scenario: Drag the second route box to x=151, keeping y=230 and the first box at its initial position, then pin Leaves by to Right and leave Stub on Auto. The one-pixel gap produces a zero stub. After deduplication the direct elbow starts vertically down the right edge of the first box, so the displayed route never leads out to the right before turning. The documented half-gap stub would take it out by half a pixel and put the cross leg in the gap.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/config.ts if the stub control needs to display fractional auto values
- size: line
- cause: floor truncates half-gap geometry
- confidence: sure

## The minimap loses its left edge in the phone-width layout
- where: apps/guide-stoat/src/steps/37-views/minimap.ts:15 (minimapRectIn)
- scenario: Mount Views in the 375 CSS pixel frame used by the narrow-layout test. Even before theme padding, the seam leaves the left pane at most 185 pixels when the row splits in half. The minimap needs 188 pixels, so its x coordinate is negative. The canvas clips part of the overview and the pointer cannot reach the clipped part. The minimap should fit and remain interactive within the left canvas.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed minimap width and fit inside a responsive pane
- confidence: sure

## Selection-only changes can be lost after the first page hide
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx:73 (SessionsEditor)
- scenario: Open Sessions, switch browser tabs to hide it once, then return and click the Start box without moving either camera. Reload or leave again. The first hide consumed the pending autosave. The selection changes in the pane's own subscription, so the component that calls useAutosave does not render to schedule another save. The previously saved selection returns instead of Start.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: exit-only autosave is not subscribed to pane selection changes
- confidence: sure

## Canceling a resize in a narrowed frame loses the remembered pane width
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)
- scenario: Start with the default 400 pixel left pane, then narrow the frame until the row is 504 pixels and the pane is clamped to 300. Drag it to 250 and press Escape. ResizeHandle sends the visible start value of 300 through onInput on cancel, which overwrites the remembered 400. Widening the frame now restores 300. The same sequence affects the Sessions divider.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx, apps/guide-stoat/src/steps/37-views/split.ts
- size: function
- cause: transient resize input overwrites the remembered width
- confidence: sure

## The narrow-frame assertion misses overflow on the left
- where: apps/guide-stoat/src/steps/37-views/testing/narrowFrame.tsx:20 (expectPanesFit)
- scenario: A CSS regression moves the left pane 20 pixels outside the frame using a negative horizontal offset, with both pane widths still above 100 pixels and both right edges still inside the frame. The shared helper passes for Home and End even though its stated contract is that both panes stay inside the frame.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: only the right edge of each pane is checked
- confidence: sure

## The dot shader aliases when the grid is smaller than a pixel
- where: apps/guide-stoat/src/steps/39-renderer/background.ts:35 (BACKGROUND_GLSL and BACKGROUND_WGSL)
- scenario: On a 1× display, set Dot spacing to 8 and zoom out to the canvas minimum of 10%. Each cell is then 0.8 pixels wide. The shader samples a folded distance once per pixel, and the derivative compares those folded samples instead of measuring the footprint across the grid. The result produces a screen-space pattern that changes as the canvas pans. The subpixel grid should converge to its average coverage.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: edge antialiasing samples a discontinuous derivative after the periodic wrap
- confidence: likely

## Files read
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.tsx
apps/guide-stoat/src/steps/33-routing-lab/config.ts
apps/guide-stoat/src/steps/33-routing-lab/layers.ts
apps/guide-stoat/src/steps/33-routing-lab/route.ts
apps/guide-stoat/src/steps/33-routing-lab/routeInstrument.tsx
apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts
apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx
apps/guide-stoat/src/steps/37-views/Pane.tsx
apps/guide-stoat/src/steps/37-views/Views.css
apps/guide-stoat/src/steps/37-views/Views.tsx
apps/guide-stoat/src/steps/37-views/minimap.ts
apps/guide-stoat/src/steps/37-views/split.ts
apps/guide-stoat/src/steps/37-views/testing/narrowFrame.tsx
apps/guide-stoat/src/steps/38-sessions/Pane.tsx
apps/guide-stoat/src/steps/38-sessions/Sessions.css
apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
apps/guide-stoat/src/steps/38-sessions/documents.ts
apps/guide-stoat/src/steps/38-sessions/saved.ts
apps/guide-stoat/src/steps/39-renderer/Shading.css
apps/guide-stoat/src/steps/39-renderer/Shading.tsx
apps/guide-stoat/src/steps/39-renderer/background.ts
<!-- done: 6 findings, files read: 21 -->
