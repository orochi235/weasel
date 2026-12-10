## A page whose one context probe was refused reports itself unusable for good, so a later caller error relaunches Chromium
- where: packages/headless/src/page.ts:58 (serveHeadlessPage → replaceIfLost / usable)
- scenario: the page's WebGL2 context is lost (GPU process reset) and `replaceIfLost` runs `probeContext()` while the GPU process is still coming back, so the probe gets `null` and `refused` becomes `true`. Later renders on the new session get a context and succeed, but nothing ever resets `refused`, so `usable()` stays `false`. The next render that fails for an ordinary reason, such as a scene naming a registry function the page lacks or a render too big for the drawing buffer, makes the host's `call` see `!usable` and `drop` the page: with a launched browser it closes Chromium and the next render launches a new one, cold caches and all. What should happen: a session that has since got a context counts as usable, so `refused` is reset (or the probe result ignored) once the replacement's canvas holds a live context.
- evidence: read
- severity: low
- fix: packages/headless/src/page.ts
- size: line
- cause: sticky probe result never cleared
- confidence: likely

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

<!-- done: 1 findings, files read: 11 -->
