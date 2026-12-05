## Opacity HUD flips to "Opacity 0%" while it fades out
- where: apps/draw/src/opacityScrub/OpacityHud.tsx:13 (OpacityHud)
- scenario: scrub to 60% and release O → `percent` becomes null, `display` becomes 0, and the chip reads "Opacity 0%" for the whole `--wzl-motion-fast` fade instead of keeping the last value it showed
- evidence: read
- severity: low
- fix: apps/draw/src/opacityScrub/OpacityHud.tsx
- size: function
- cause: hidden state renders a placeholder value instead of the last shown one
- confidence: sure

## openSession leaves the IndexedDB connection open when the move from localStorage throws
- where: apps/draw/src/openSession.ts:21 (open)
- scenario: `openRecords` succeeds and is writable, then `moveFromLocalStorage` rejects (a `records.flush()` or `writeSession` failing) → the catch returns `undefined` and the session falls back to localStorage, but `records` is never `stopWriting()`/`close()`d, so the open connection (and any write it still holds) stays alive for the page and can block a later version upgrade of the `weaseldraw` database
- evidence: read
- severity: low
- size: function
- cause: catch path skips the cleanup the non-writable path does
- confidence: likely

## A localStorage session without a scene entry is moved with its history or document as the primary
- where: apps/draw/src/openSession.ts:61 (moveFromLocalStorage)
- scenario: IndexedDB holds no `LS_KEY` and localStorage holds only `SCENE_HISTORY_KEY` and/or `DOC_KEY` (left from an earlier partial clear) → `found[0]` is the history or doc entry, so `writeSession` writes an orphan undo stack/document into IndexedDB as the session's primary, where it loads beside an empty drawing; conversely, when IndexedDB does hold `LS_KEY` and localStorage has only those orphans (`local === undefined`), the function returns early and never clears them, so they are re-read on every visit
- evidence: read
- severity: low
- size: function
- cause: primary picked by position, not by key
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
