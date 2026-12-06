## Opacity scrub steps a fixed 5% per wheel event, so a trackpad swipe slams opacity to 0 or 100
- where: apps/draw/src/opacityScrub/useOpacityScrub.ts:146 (nudge run)
- scenario: on a macOS trackpad or a high-resolution wheel, one short swipe delivers dozens of wheel events, each with a small `deltaY`, plus momentum events after the fingers lift. `Math.sign(delta) * step` moves 5% (or 1% with Shift) per event whatever its size, so a light swipe runs opacity from 100% to 0% and fine control is impossible. It should accumulate delta into notches (or scale by delta magnitude) the way a wheel "notch" is meant to read.
- evidence: read
- severity: medium
- size: function
- cause: sign of delta used, magnitude ignored
- confidence: likely

## The opacity chip reads "Opacity 0%" while it fades out
- where: apps/draw/src/opacityScrub/OpacityHud.tsx:13 (OpacityHud)
- scenario: release O after scrubbing to 60%: `percent` becomes null, the text flips at once to `percent ?? 0` = "Opacity 0%", and that wrong value stays visible for the whole `opacity` transition. It should keep showing the last value until hidden.
- evidence: read
- severity: low
- fix: apps/draw/src/opacityScrub/OpacityHud.tsx
- size: line
- cause: null mapped to 0 instead of last shown value
- confidence: sure

## Selecting a group and holding O does nothing; the wheel zooms the view instead
- where: apps/draw/src/opacityScrub/useOpacityScrub.ts:63 (readSnapshot / snapshotsOf)
- scenario: select a group (Cmd+G) of filled shapes and hold O: the group node has no fill or stroke, so `readSnapshot` returns null, `snapshots.size === 0`, no session opens, and the wheel falls through to the viewport. Its members are never scrubbed. The selection's paints should include the painted descendants of selected containers.
- evidence: read
- severity: medium
- size: function
- cause: only selected ids themselves read, no descent into groups
- confidence: likely

## A session the move from localStorage fails partway leaves the IndexedDB records open
- where: apps/draw/src/openSession.ts:28 (open)
- scenario: `openRecords` succeeds, then `moveFromLocalStorage` rejects (a `flush`, `writeSession` or `setAside` write throws, e.g. quota): the catch returns `undefined` without `records.stopWriting()` / `records.close()`, unlike the `!records.writable` path. The connection stays open for the page's life (blocking a version change from another tab), and `opening` caches `undefined` so the app keeps writing to localStorage beside an open IndexedDB cache.
- evidence: read
- severity: low
- size: function
- cause: catch path skips close
- confidence: likely

## Moving a newer localStorage scene into an IndexedDB holding no scene keeps that store's stale history and document
- where: apps/draw/src/openSession.ts:62 (moveFromLocalStorage)
- scenario: IndexedDB holds `SCENE_HISTORY_KEY` and/or `DOC_KEY` but no `LS_KEY` (scene removed or never written there), and localStorage holds a scene without one of those keys. The `records.has(LS_KEY)` branch is skipped, so the delete-the-rest loop never runs; `writeSession` writes the local keys and the stale IndexedDB undo stack or document loads beside the moved drawing — exactly what the comment on the other branch says must not happen.
- evidence: read
- severity: low
- size: line
- cause: stale-key purge only on the has(LS_KEY) branch
- confidence: likely

## Files read
apps/draw/src/opacityScrub/OpacityHud.module.css
apps/draw/src/opacityScrub/OpacityHud.tsx
apps/draw/src/opacityScrub/computeScrubbedPaints.ts
apps/draw/src/opacityScrub/useOpacityScrub.ts
apps/draw/src/openSession.ts
apps/draw/src/openSvg.ts
apps/draw/src/outlinesAdapter.ts
apps/draw/src/page.css
apps/draw/src/pageLayers.ts
apps/draw/src/pages/DrawPageStrip.tsx
apps/draw/src/pages/drawPages.ts
apps/draw/src/pages/pageCommands.ts
apps/draw/src/pages/pageStrip.css
apps/draw/src/paintRenderers.tsx
apps/draw/src/paperSizes.ts
apps/draw/src/pasteOmissions.ts

<!-- done: 5 findings, files read: 16 -->
