## A failed atlas load fires its glyph-ready signal while the variant still counts as loading, so a microtask remeasure caches a pending miss for good
- where: packages/font/src/registerFont.ts:204 (fetchVariant catch), packages/font/src/registerFont.ts:166 (loadVariant)
- scenario: Eager `registerFont('Brand', 400, '/bad.json', '/bad.png')` whose fetch 404s, with diagram's `installFaceRemeasure` installed. In `fetchVariant`'s catch, `notifyGlyphReady()` runs and `faceRemeasure` queues `run` as a microtask. Only after that does `fetchVariant` throw, and `loadVariant`'s `load.then(settleLoad, …)` reaction, which removes the key from `loads` and records `failures`, is queued behind it. `run` remeasures first. `variantKeysOf('Brand')` still holds `400|normal`, `chainPick` picks it, and `atlasServe` returns `pendingMiss`. So the text lays out as nothing, with no substitution and no warning. `run` records the current `faceGeneration`, and nothing bumps it again after `settleLoad`, so the text stays invisible. It should substitute or warn, the way the catch's own comment promises ("the relayout this triggers is where that warning finally gets to fire"). Anything else that reacts to the signal in a microtask, or synchronously, sees the same stale state.
- evidence: read (registerFont.ts, glyphReady.ts `notifyGlyphReady` emits synchronously, diagram/src/faceRemeasure.ts `queueMicrotask(run)`)
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: function
- cause: notify fires before loads/failures bookkeeping settles
- confidence: likely

## The default family that failed to load is reported as "never registered"
- where: packages/font/src/resolveFontVariant.ts:116 (missResolveResult), packages/font/src/registerFontWarnings.ts:73 (warnUnregisteredDefaultOnce)
- scenario: `setDefaultFontFamily('Brand')` plus `registerFont('Brand', …)` with a URL that 404s, under the `'substitute'` policy. Text in Brand takes the `fallback === family` branch. `fontRegistry.has('Brand')` is false because nothing landed, so the warning says Brand "was never registered … names a family with no registered variants at all" and tells the user to call `registerFont`, which they already did. The same wrong text fires for an explicit default that is an outline family missing this variant, or an explicitly enrolled canvas family where no canvas is available. The branch should key on `isRegisteredFamily`, as `warnMissingFamilyOnce` does, and say the load failed. Relatedly, `warnUnusableDefaultOnce` (line 107) passes `fallbackServed = isRegisteredFamily(fallback)` for a fallback whose loads all failed. It then says the fallback "has no variant that can serve 400/normal" and advises baking that variant, when the real fault is the URLs.
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/registerFontWarnings.ts
- size: function
- cause: registry membership used as "registered"
- confidence: sure

## registerFont throws synchronously from a Promise-returning call on a URL conflict
- where: packages/font/src/registerFont.ts:131 (registerFont → claimFontUrls)
- scenario: `registerFont('Inter', 400, a.json, a.png).catch(report)` and then `registerFont('Inter', 400, b.json, b.png, { lazy: true }).catch(report)`. The second call throws out of `claimFontUrls` before any promise exists, so `.catch` never sees it. The exception escapes the caller's chain, typically from module-init code that registers fonts fire-and-forget. Every other failure of this function arrives as a rejection.
- evidence: read
- severity: low
- size: line
- cause: sync throw in promise API
- confidence: sure

## Files read
packages/font/src/metrics.entry.ts
packages/font/src/pbt.fixture.ts
packages/font/src/registerFont.ts
packages/font/src/registerFontWarnings.ts
packages/font/src/resolveFontVariant.ts
packages/font/src/resolveGlyph.ts
packages/font/src/resolveResult.ts
packages/font/src/sfnt.entry.ts
packages/font/src/test-seams.ts
packages/font/src/testing/dynamic.ts
packages/font/src/testing/registerTestFont.ts
packages/font/src/textSdf.ts
packages/font/src/textSdfWgsl.ts
packages/font/src/textureCacheKey.ts
packages/font/src/textureSink.ts
packages/font/src/variantKey.ts
packages/font/src/warmFonts.ts

<!-- done: 3 findings, files read: 17 -->
