# labkit.surface findings

## A painter registered after its tile's last dirty frame is never run until something else dirties the tile
- where: packages/labkit/src/surface/useTiledSurface.ts:118 (createSurfaceHandle `registerPainter`), packages/labkit/src/surface/tiledSurface.ts:197 (`holdPainter`)
- scenario: a tile is placed, measured and its frame delivered while no painter holds its id (`paintTiles` skips it). The painter registers afterwards: e.g. examples/3d-lab/SolidInstrument.tsx:160 registers inside an effect gated on `useSurfaceCanvas('under')`, which is null until the owner's canvas mounts, and re-registers (with a fresh renderer) whenever `scene`, `snapMarks`, `feed`, … change. `holdPainter` neither marks the id dirty nor schedules a frame, so the new painter does not run: the tile stays blank (first case) or shows the previous painter's pixels/state (re-registration) until an unrelated invalidate or retile. Registering a painter should dirty its id and schedule, as registering a tile does.
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/useTiledSurface.ts, packages/labkit/src/surface/tiledSurface.ts
- size: line
- cause: registration records the painter but requests no frame
- confidence: likely

## `inTopLayer` loses `:modal` and `:fullscreen` on any engine that rejects one of the three pseudo-classes
- where: packages/labkit/src/surface/clip.ts:107 (inTopLayer)
- scenario: on an engine without `:popover-open` (Safari < 17, Firefox < 125) or unprefixed `:fullscreen` (Safari < 16.4), `el.matches(':popover-open, :modal, :fullscreen')` throws for the whole selector list, so a tile inside a `showModal()` dialog is reported not in the top layer; its ancestors' overflow clips (which do not reach a top-layer element) are applied and its `visible` rect is cut wrongly, possibly to zero. Each pseudo-class should be tried on its own.
- evidence: read
- severity: low
- size: function
- cause: one try around a selector list that fails as a unit
- confidence: likely

## Overflow on table-internal boxes is counted as clipping
- where: packages/labkit/src/surface/clip.ts:21 (hasClipBox)
- scenario: `overflow: hidden` on a `<tr>`, `<tbody>`/`<thead>` (display `table-row`, `table-row-group`, …) does not clip in browsers — overflow applies only to block containers, flex and grid containers. `hasClipBox` excludes only `contents` and `inline`, so a tile in a table cell under such a row gets its `visible` rect cut to the row's padding box, which can hide part of a tile that is actually showing.
- evidence: read
- severity: low
- size: line
- cause: display allow-list too broad
- confidence: likely

## Files read
packages/labkit/src/surface/SurfaceContext.ts
packages/labkit/src/surface/clip.ts
packages/labkit/src/surface/composeRects.ts
packages/labkit/src/surface/deviceRect.ts
packages/labkit/src/surface/index.ts
packages/labkit/src/surface/measureTiles.ts
packages/labkit/src/surface/rect.ts
packages/labkit/src/surface/shadowScrolls.ts
packages/labkit/src/surface/tiledSurface.ts
packages/labkit/src/surface/useElementWatch.ts
packages/labkit/src/surface/useSurfaceTile.ts
packages/labkit/src/surface/useTiledSurface.ts

<!-- done: 3 findings, files read: 12 -->
