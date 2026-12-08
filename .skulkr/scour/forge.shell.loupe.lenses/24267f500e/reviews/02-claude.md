## A Pixels capture still in flight overwrites the side's fresh shot after the reticle has gone back, freezing the lens
- where: packages/forge/src/shell/loupe/pixelsLens.ts:121 (attachPixelsLens → run), with the fresh branch at :160
- scenario: The reticle sits on trial A, and the side holds a fresh shot of A. The user moves the reticle to trial B. After `LENS_REST_MS`, `run` starts a capture of B and sets `pending = tokenB`. Before that capture returns, the user moves back to A. `measure` finds A's shot fresh: it paints A and sets `wanted` to A, but leaves `pending` alone. Capture B then returns. `pending === tokenB` still holds and the revision has not changed, so `run` calls `shared.keep(side, B…)`. That replaces A's shot and closes A's bitmap. It then calls `measure()` from inside the `try`, before `finally` clears `pending`. That measure finds no fresh shot for A, sees `wanted.key === A && pending !== null`, and returns without painting or scheduling. From then on, every reticle move within A (every `update`) finds no fresh shot. The canvas keeps the old crop at the old point and does not follow the reticle. A new capture of A goes out only after the reticle rests for `LENS_REST_MS`, and then has to wait for the round trip. The B capture was also wasted. Expected: a capture whose key is no longer wanted is closed rather than kept, or the fresh branch abandons the in-flight token, so A's shot survives and the lens keeps tracking the reticle.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: line
- cause: run keeps a capture without checking it is still `wanted`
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

<!-- done: 1 findings, files read: 8 -->
