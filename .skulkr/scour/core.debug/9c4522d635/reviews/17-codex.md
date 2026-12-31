## The frame panel extends beyond narrow canvases and loses its numeric values
- where: packages/core/src/debug/overlayPanels.ts:122 (framePanelLines)
- scenario: Enable fps on a 140 CSS pixel wide canvas with enough height. The available row width is 16 characters, but the five-character minimum label plus numeric columns produces a 22-character row. emitPanels sends those rows straight to the renderer, so the box extends past the canvas and timing values are clipped. The layout should fit the values into the available width or omit rows it cannot show.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fixed column widths exceed available space
- confidence: sure

## A short canvas loses its FPS display once the first paint cost is available
- where: packages/core/src/debug/overlayPanels.ts:167 (emitPanels)
- scenario: Enable fps on a 400 × 70 CSS pixel canvas. The two initial rate rows fit. Once a paint cost is available, the frame minimum jumps to four rows while the canvas still has room for three. fitRows returns no rows and the entire panel disappears, although the rate and interval can still fit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mandatory row count increases when paint stats arrive
- confidence: sure

## The stacked panel layout can hide a layer list it has room to display
- where: packages/core/src/debug/overlayPanels.ts:168 (emitPanels)
- scenario: On a 240 × 122 CSS pixel canvas with fps and layers enabled, several normally named layers can make the two panels too wide to sit side by side. With at least six frame rows, the seven-row frame capacity is reduced to five to reserve room. Five frame rows leave only 20 pixels for the layer panel, which needs 22 for one row. The overlay shows a hidden-layer notice even though using four frame rows would leave 34 pixels for the layer panel.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: row reservation omits the panel's padding and inter-panel margin
- confidence: sure

## Wide glyphs overrun the layer panel and the edge of the canvas
- where: packages/core/src/debug/overlayPanels.ts:38 (panelWidth)
- scenario: Enable layers on a 240 CSS pixel wide canvas and draw a layer with a long Japanese id such as 背景画像編集確認用下書きレイヤー. The panel is right-aligned using 6.6 pixels per code unit, but full-width Japanese glyphs in a typical fallback face use about 11 pixels at the panel's font size. The text overruns the box and clips at the canvas edge even when the character-count check says it fits. The box and truncation should use the rendered glyph advances.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fixed ASCII-width estimate for fallback glyphs
- confidence: likely

## The viewport readout clips the new zoom value on narrow canvases
- where: packages/core/src/debug/createDebugOverlayLayer.ts:342 (emitViewport)
- scenario: Zoom uniformly from 1 to 2 on a 180 CSS pixel wide canvas with viewport debugging enabled. The single row is longer than the 23-character budget, so emitPanels cuts the new scale to a fragment. An abbreviated or wrapped readout can keep the full value visible.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: uniform zoom readout bypasses width-aware formatting
- confidence: sure

## Turning debug off and back on strands an active pan on the old sink
- where: packages/core/src/debug/useDebugSink.ts:45 (useDebugSink)
- scenario: Start a drag pan with viewport debugging on, then commit debug=false and re-enable viewport debugging while holding the drag. viewportDragPan retains the sink captured at press time. The hook creates a fresh sink on re-enable and never clears the old sink's live flags, so further drag updates write to the detached sink and the visible overlay gets no viewport record until a new gesture starts.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: the sink's lifetime is shorter than the gesture's reference
- confidence: sure

## Files read

packages/core/src/debug/createDebugOverlayLayer.ts
packages/core/src/debug/createDebugSink.ts
packages/core/src/debug/defaultTheme.ts
packages/core/src/debug/features.ts
packages/core/src/debug/flag.ts
packages/core/src/debug/frameStats.ts
packages/core/src/debug/index.ts
packages/core/src/debug/overlayPanels.ts
packages/core/src/debug/override.ts
packages/core/src/debug/parseDebugFlags.ts
packages/core/src/debug/types.ts
packages/core/src/debug/useDebugSink.ts

<!-- done: 6 findings, files read: 12 -->
