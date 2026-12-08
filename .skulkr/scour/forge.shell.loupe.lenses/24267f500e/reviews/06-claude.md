## A Pixels capture still in flight after the reticle returns to a fresh shot overwrites that shot, and the lens then fails to recapture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:119 (attachPixelsLens run / measure)
- scenario: reticle over trial A with a fresh shot; it moves to trial B, so after LENS_REST_MS a capture of B starts (`pending` = token). Before B answers, the reticle moves back to A: `measure` finds A's shot fresh, sets `wanted` to A and paints it, but leaves `pending` alone. B's capture then resolves: `pending === token` and the revision is unchanged, so `shared.keep(side, B)` replaces (and closes) A's shot under the same side. The `measure()` called from inside `run` sees A's key, B's shot (not fresh) and `wanted.key === key && pending !== null` (the `finally` has not cleared `pending` yet), so it returns without scheduling. The lens now holds no shot of what it aims at: the canvas keeps A's old pixels at the old crop, and the next reticle move inside A doesn't repaint, waiting LENS_REST_MS plus a capture for an image it already had. It should drop the capture once nothing wants its key, or check `target.key === wanted?.key` before `keep`.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: function
- cause: fresh path doesn't void the in-flight token; measure runs before pending clears
- confidence: likely

## A story whose box exceeds the capture's device-pixel limit fails at the server instead of being reported unavailable, and every remeasure re-posts it
- where: packages/forge/src/shell/loupe/capturePayload.ts:92 (capturePayload)
- scenario: a host taller or wider than 16384 / dpr CSS px (for example 5500 px at a DPR 3 comparison). `capturePayload` checks only that the box is positive, so it sends the payload. `parsePayload` rejects it ("box must span at most 16384 device pixels…"), and the Pixels lens shows "Capture failed: …". On the next measure (scroll, resize, remeasure), `say(null)` clears that message and, because `pending` is null, schedules the same doomed POST again. Expected: the limit is checked against `MAX_DEVICE_PX` on the client (either return `unavailable` or lower the DPR to fit), as the other server-side constraints are.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/shell/loupe/pixelsLens.ts
- size: line
- cause: server limit not mirrored in the client check
- confidence: likely

## describeComparison prints an object or array arg as "[object Object]"
- where: packages/forge/src/shell/loupe/conditions.ts:100 (describeComparison)
- scenario: a custom comparison with `args: { style: { stroke: 2 } }` or an array value is named "Arg style = [object Object]" (an array is named by its comma-joined elements). Expected: a readable value, for example `stableStringify`/JSON for non-primitives.
- evidence: read
- severity: low
- size: line
- cause: String() on non-primitive values
- confidence: sure

## Files read
packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 3 findings, files read: 8 -->
