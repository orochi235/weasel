## A marker-only stroke counts as fully opaque, so the scrub's base is wrong and the selection can't be brightened
- where: apps/draw/src/opacityScrub/computeScrubbedPaints.ts:15 (brightestAlphaOf)
- scenario: `resolveStroke` returns a stroke with no `paint` when it carries a marker, and `paintAlpha(undefined)` is 1. Select a line with arrowheads and no stroke paint, plus a shape filled at 40%, then hold O. The base is 1, so the HUD opens at 100%. Scrolling up can't take the fill past `0.4 * 1 / 1`, so it stays at 40%. A marker-only node selected alone gives a base of 1 and a HUD that moves while nothing changes. It should count only strokes that have a paint (`stroke?.paint ? paintAlpha(stroke.paint) : 0`), which is what the docstring promises ("0 when neither paints").
- evidence: read (packages/paint/src/resolvePaint.ts:38-39, packages/paint/src/paintDefaults.ts:108-110)
- severity: low
- fix: apps/draw/src/opacityScrub/computeScrubbedPaints.ts, apps/draw/src/opacityScrub/useOpacityScrub.ts (readSnapshot accepts marker-only strokes the same way)
- size: line
- cause: resolveStroke's marker case treated as painted
- confidence: sure

## The opacity HUD reads "Opacity 0%" while it fades out
- where: apps/draw/src/opacityScrub/OpacityHud.tsx:13 (OpacityHud)
- scenario: scrub to 70% and let go of O. `percent` becomes null, `display` falls back to 0 right away, and the chip shows "Opacity 0%" for the whole `--wzl-motion-fast` fade, not the 70% just set. It should keep showing the last value through the fade, for example by remembering the last non-null percent.
- evidence: read
- severity: low
- size: function
- cause: hidden state renders a placeholder value during the fade
- confidence: sure

## Moving a session from localStorage mishandles a history or document entry found without a scene entry
- where: apps/draw/src/openSession.ts:51 (moveFromLocalStorage)
- scenario: localStorage holds `SCENE_HISTORY_KEY` and/or `DOC_KEY` but no `LS_KEY`. If IndexedDB has a scene, the function returns at `if (local === undefined) return;`, so those entries stay in localStorage for good. A later visit where IndexedDB won't open would load them beside a different drawing. If IndexedDB has no scene, `primary` is the history entry (`found[0]`), so `writeSession` writes an undo stack or document with no scene into IndexedDB. Without a local scene, those entries should be cleared, or at least never written as the primary.
- evidence: read
- severity: low
- size: function
- cause: assumes found[0] is LS_KEY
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

<!-- done: 3 findings, files read: 16 -->
