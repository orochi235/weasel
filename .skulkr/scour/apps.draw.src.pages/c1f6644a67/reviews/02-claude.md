## Opacity scrub does nothing for a selected group: only nodes with their own fill or stroke are snapshotted
- where: apps/draw/src/opacityScrub/useOpacityScrub.ts:66 (readSnapshot / snapshotsOf)
- scenario: select a Cmd+G group of filled rects, hold O and turn the wheel → `readSnapshot` returns null for the group (it has no fill or stroke of its own), no session opens, and the wheel pans the viewport instead. The hook's doc says it scrubs "the selection's opacity"; a group is an ordinary selection, and its painted descendants should be scrubbed together (they share one `base`, so ratios are kept).
- evidence: read
- severity: medium
- size: function
- cause: snapshot ids are the selection's ids, not their painted descendants
- confidence: likely

## A session's undo stack or document left in localStorage without its scene is moved as if it were the scene, or left behind forever
- where: apps/draw/src/openSession.ts:51 (moveFromLocalStorage)
- scenario: localStorage holds `SCENE_HISTORY_KEY` and/or `DOC_KEY` but no `LS_KEY` (e.g. the scene write failed on quota after history was written). If IndexedDB already has a scene, the function returns at `if (local === undefined) return;` and never clears them, so they sit in localStorage and load beside a different drawing on any later visit where IndexedDB does not open. If IndexedDB has no scene, `const [primary, ...dependents] = found` takes the history entry as the primary and `writeSession` writes an undo stack with no scene. Should: move only when `LS_KEY` is present (it is the primary), and clear orphaned dependents otherwise.
- evidence: read
- severity: low
- size: function
- cause: primary taken positionally from `found`; orphan dependents not cleared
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

<!-- done: 2 findings, files read: 16 -->
