## `dispose` rejects, and stays rejected, when closing the page fails, as with a caller's browser already closed
- where: packages/headless/src/host.ts:186 (dispose)
- scenario: a caller passes `browser`, renders once, then tears down in the order `await browser.close(); await host.dispose()`. `dispose` calls `close(opened)` → `opened.context.close()` on a context whose browser is gone; Playwright's channel call rejects with a target-closed error, so `Promise.all` rejects and `disposing` memoizes that rejection: this and every later `dispose()` / `[Symbol.asyncDispose]` (an `await using` block's exit) throws. `open`'s own cleanup (`.catch(() => undefined)`, with the comment "A cleanup that fails too, as on a browser already gone…") and `drop` (`.catch(() => undefined)`) both swallow the same failure; `dispose` is the one path that does not. The doc promises "Idempotent: every call settles once the first has closed them". Should: treat a page or context already gone as closed (catch the close, or skip it when `gone(opened)`).
- evidence: read (Playwright's rejection of `context.close()` on a disconnected browser reasoned from its client, not run here: no node_modules)
- severity: medium
- fix: packages/headless/src/host.ts
- size: line
- cause: dispose's close not guarded like open's and drop's
- confidence: likely

## A `toJSON()` snapshot with no path in it has its node data's `coords` / `commands` arrays rewritten as Float32/Uint8 typed arrays
- where: packages/headless/src/protocol.ts:60 (sceneToWire)
- scenario: a scene of only `shape` marks (no `path` data, so no typed array anywhere) whose node `data` carries `coords: [40.712776, -74.005974]`, passed as `scene.toJSON()` — the form the README's usage example offers ("a live Scene, or its toJSON() snapshot"). `holdsTypedArray` finds none, so the snapshot is read as encoded: `decodeSnapshot` turns `data.coords` into a `Float32Array` (values rounded to float32, e.g. 40.71277618408203) and a `commands: [..]` array into a `Uint8Array` (values wrapped mod 256). A page script's painter reading that data gets different values and a different type than the live scene holds. Passing the live scene works, so the same scene renders differently by which of the two README-endorsed forms is sent. The `NodeRenderArgs.scene` jsdoc mentions the rule, the README does not.
- evidence: read
- severity: low
- fix: packages/headless/README.md, packages/headless/src/protocol.ts
- size: function
- cause: encoded-vs-decoded guessed from the absence of typed arrays
- confidence: sure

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

<!-- done: 2 findings, files read: 11 -->
