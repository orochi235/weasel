# headless — blind review findings

No defects found that I would defend to a fixer. Checked and cleared:

- host.ts open/drop/dispose races: concurrent renders on a gone page (second `drop` no-ops on `opening !== pending`), dispose during open (live rechecks `disposed`), failed open (`opening` reset), cleanup errors not masking the cause.
- page.ts lost-context handling against core's `createRasterSession`: the session calls `getContext('webgl2', attrs)` as soon as `createCanvas` returns, so `lost()`/`usable()` calling `getContext('webgl2')` gets that same context and never creates one with default attributes first.
- protocol.ts `checkResultBytes` precheck uses `pixelRenderSize`, which matches the page's output size: `pixelRatio` does not change the raster size (`renderSceneToPixels.ts:78`).
- `camera` validation covers every `View` field (`packages/geom/src/view.ts:11`).
- Typed arrays inside `overlay` cross `page.evaluate`: playwright-core 1.65.1 serializes typed arrays.
- host `render` copies the decoded Buffer, so no pooled memory leaks out through `data.buffer`.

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
