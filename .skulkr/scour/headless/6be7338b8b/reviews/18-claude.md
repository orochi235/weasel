# headless — blind review findings

No defects found that I would defend to a fixer. Traced and cleared:

- host.ts: open/close lifecycle (pageerror race guarded by `settled`, cleanup on a failed open for both launched and caller-owned browsers), `drop`/`live` races between concurrent renders (guarded by `opening !== pending`), `dispose` during an open or an in-flight render (render's catch no-ops because `opening` is already null), result decode copying out of Node's Buffer pool.
- page.ts: lost-context replacement (`createRasterSession` calls `createCanvas` once per session, so `canvas` tracks the session's only canvas), `usable()` after a refused replacement, per-render fresh readback buffers (no interleaving hazard across the `await rasterToPng`), `toBase64` chunking and string-length bound.
- protocol.ts: `readPageRequest` checks against `checkPixelRenderRect` / `pixelRenderSize` (pixelRatio does not change output size, so the RGBA byte check is right), `View` has only `x`, `y`, `scale`, so camera validation is complete; `sceneToWire` branches.
- pageLoad.ts, testing/*: no issues.

## Files read
packages/headless/src/defaultPage.ts
packages/headless/src/host.ts
packages/headless/src/index.ts
packages/headless/src/page.ts
packages/headless/src/pageLoad.ts
packages/headless/src/protocol.ts
packages/headless/src/testing/compareRaster.ts
packages/headless/src/testing/fixtureScene.ts
packages/headless/src/testing/protocol.ts
packages/headless/src/testing/registeredPage.ts
packages/headless/src/testing/registeredScene.ts

<!-- done: 0 findings, files read: 11 -->
