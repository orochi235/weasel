## A Pixels capture still in flight overwrites a side's fresh shot and leaves no recapture scheduled, so the image stops following the reticle
- where: packages/forge/src/shell/loupe/pixelsLens.ts:141 (attachPixelsLens, measure — fresh branch) with :114-117 (run)
- scenario: Lens over trial A has a fresh shot for key A. The reticle crosses into trial B; after `LENS_REST_MS` `run` starts capturing B (`pending` = B's token). Before B's capture returns, the reticle moves back over A: `measure` finds shot A still fresh, sets `wanted` = A and `cancel()`s the timer, but leaves `pending` set. B's capture then arrives with `pending === token` and an unchanged revision, so `run` calls `shared.keep(side, B)`, which replaces and closes shot A, then calls `measure()`. That measure finds shot B not fresh for key A, and because `pending` is still B's token (cleared only in `finally`) it hits `wanted?.key === key && pending !== null` and returns without scheduling anything. The canvas keeps A's old paint, but every later reticle move within A finds no fresh shot and paints nothing, so the image freezes at its old offset until a later measure schedules a recapture of A, which takes another `LENS_REST_MS` plus the capture time. That recapture fetches an image the lens already had. Expected: once the lens has gone back to a fresh shot, the in-flight capture it no longer wants should be dropped (its bitmap closed), not kept over the shot the lens is showing.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: line
- cause: the fresh branch doesn't invalidate `pending`
- confidence: likely

## Files read
packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 1 findings, files read: 8 -->
