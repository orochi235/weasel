## Opacity HUD flips to "Opacity 0%" while it fades out
- where: apps/draw/src/opacityScrub/OpacityHud.tsx:13 (OpacityHud)
- scenario: scrub a selection to 60% and release O → `percent` becomes null, the chip switches to `hudHidden` and fades over `--wzl-motion-fast`, but `display = percent ?? 0` makes the fading chip read "Opacity 0%" instead of the last value, 60%. It should keep showing the last non-null percent through the fade.
- evidence: read
- severity: low
- fix: apps/draw/src/opacityScrub/OpacityHud.tsx
- size: function
- cause: null mapped to 0 rather than last value kept
- confidence: sure

## Every wheel event steps opacity a full 5% whatever its magnitude, so a trackpad swipe slams it to 0 or 100
- where: apps/draw/src/opacityScrub/useOpacityScrub.ts:140 (nudge run)
- scenario: on a macOS trackpad (pixel-mode wheel events, dozens per swipe with small deltaY) holding O and swiping lightly fires one nudge per event, each `Math.sign(delta) * 0.05`, so a short swipe moves 20 steps and lands on 0% or 100%. Shift ("finer") still moves 1% per event. The step should scale with, or accumulate, the delta (and respect `deltaMode`) so one mouse notch is one step.
- evidence: read
- severity: medium
- fix: apps/draw/src/opacityScrub/useOpacityScrub.ts
- size: function
- cause: delta reduced to its sign
- confidence: likely

## A throw while moving the localStorage session leaves the IndexedDB records open and never closed
- where: apps/draw/src/openSession.ts:21 (open)
- scenario: `openRecords` succeeds and is writable, then `moveFromLocalStorage` throws (e.g. `writeSession` or `records.flush` rejects on a quota error). The catch logs and resolves `undefined`, so draw runs on localStorage, but `records` is never `stopWriting()`/`close()`d: its IDB connection stays open for the page's life (blocking a later version upgrade or delete) and any writes queued by the partial move can still land, so the two stores diverge. The catch should close the records it opened, as the `!writable` path does.
- evidence: read
- severity: low
- fix: apps/draw/src/openSession.ts
- size: line
- cause: teardown missing on the error path
- confidence: likely

## A localStorage session without its scene entry is moved with the undo history as its primary
- where: apps/draw/src/openSession.ts:59 (moveFromLocalStorage)
- scenario: IndexedDB has no `LS_KEY`, and localStorage holds `SCENE_HISTORY_KEY` and/or `DOC_KEY` but no `LS_KEY` (the scene was cleared or failed to save while the history entry stayed). `const [primary, ...dependents] = found` takes the history entry as the primary and `writeSession` writes it into IndexedDB as a session with no scene; the next load reads an undo stack beside an empty/default drawing. Likewise when IndexedDB has `LS_KEY` and localStorage has only orphaned dependents, line 47 returns and they stay in localStorage forever, to be read again on a visit where IndexedDB won't open. The primary should be the `LS_KEY` entry specifically, and orphaned dependents dropped.
- evidence: read
- severity: low
- fix: apps/draw/src/openSession.ts
- size: function
- cause: positional primary instead of keyed
- confidence: likely

## Setting a drawing aside overwrites the one set aside before it
- where: apps/draw/src/openSession.ts:85 (setAside)
- scenario: an unstamped localStorage drawing loses to IndexedDB and is kept under `SET_ASIDE_KEY`; on a later visit a second unstamped losing drawing (another tab/build writing to localStorage while IndexedDB was unavailable) is written to the same key with `records.set`, silently destroying the first kept drawing, which is exactly the data the key exists to protect.
- evidence: read
- severity: low
- fix: apps/draw/src/openSession.ts
- size: line
- cause: single fixed key for set-aside copies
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
