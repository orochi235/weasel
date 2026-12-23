## TypeDoc link captions containing unmatched brackets can break the generated Markdown link
- where: packages/forge/src/vite/typedoc/print.ts:174 (inlineTag)
- scenario: A comment uses an external link with an explicit plain-text caption such as `{@linkplain https://example.com | Closing ] bracket}`. The caption is interpolated as Markdown syntax, so the bracket closes the label early and the destination does not become the intended link.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/print.ts
- size: function
- cause: unescaped plain-text link labels
- confidence: sure

## TypeDoc signature text drops undefined from a defaulted parameter before a required parameter
- where: packages/forge/src/vite/typedoc/print.ts:149 (signatureParts)
- scenario: An exported function declares `function f(label: string = 'default', count: number) {}`. A TypeDoc parameter with type string and a default prints as `label: string` because count is required. The TypeScript caller can use `f(undefined, 2)` to select the default, but the printed signature rejects that call under strict null checks.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/print.ts
- size: function
- cause: positional requirement conflated with accepted argument types
- confidence: sure

## A synchronous watch report still triggers a write after the probe has cleaned up
- where: packages/forge/src/vite/watchProbe.ts:88 (fileEventsArrive)
- scenario: Use the synchronous WatchDir adapter exercised in watchProbe.test.ts. Its callback resolves true before the probe has written anything and removes the temporary directory. Once the adapter returns, the probe tries to write into the removed directory. The write fails and the second settlement is ignored, so the outcome claims a probe write was observed when no probe write succeeded.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchProbe.ts
- size: function
- cause: accepting a notification before issuing the probe write
- confidence: sure

## Recovery's negative URL cache grows for the lifetime of a quiet server
- where: packages/forge/src/vite/watchRecovery.ts:108 (learn)
- scenario: A running app makes GET requests to ordinary parameterized routes such as /api/items/1 and /api/items/2. Recovery calls Vite's module lookup even for these non-module responses and keeps each distinct path with no module. The set has no size or age limit and only an add event or shutdown clears it, so a long-lived server with a quiet watcher accumulates every unique path.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: unbounded negative caching of HTTP paths
- confidence: sure

## Recovery keeps polling imports dropped from a stylesheet
- where: packages/forge/src/vite/watchRecovery.ts:75 (learnDepsOf)
- scenario: Load a stylesheet with a CSS @import and let recovery learn it. Remove the import and reload the stylesheet. Learning the new graph only adds dependencies, so the removed import stays in the importer's request checks and the quiet sweep. Editing the now-unused file with no watcher event still produces a recovery warning and a synthetic watcher event. Repeated import changes accumulate stale files.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts, packages/forge/src/vite/watchServed.ts
- size: design
- cause: dependency sets never reconciled with the current module graph
- confidence: sure

## Recovery replays a reported deletion and a missed deletion with different cache behavior
- where: packages/forge/src/vite/watchRecovery.ts:121 (startRecovery)
- scenario: Serve a module with HMR disabled, then delete its file. The synthetic unlink path explicitly invalidates transforms first because Vite's unlink only unhooks importers in that configuration. The real unlink path forgets the stamp without invalidating the cached transform, so a subsequent request can still serve deleted text and recovery has discarded the information that could catch it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: transform invalidation confined to synthetic unlink
- confidence: likely

## Re-export IDs resolve for links but cannot resolve referenced component types
- where: packages/forge/src/vite/typedoc/json.ts:166 (indexProject)
- scenario: In TypeDoc JSON, a props type reference points to a re-export reflection ID. A comment targeting the same ID can link to its declaration via exportOf, but typedoc/collect.ts looks up the type through byId. Reference children are skipped by the main walk and the re-export pass only fills exportOf, so the props collector cannot expand that reference.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/json.ts, packages/forge/src/vite/typedoc/collect.ts
- size: function
- cause: alias resolution populates only the link index
- confidence: sure

## The wrapper resolver conflates distinct forge entry points in one package directory
- where: packages/forge/src/vite/wrappers.ts:50 (install)
- scenario: A Vite resolver selects a source entry for the story's own @weasel-js/forge import and resolves a helper to a built forge entry in the same checkout. The source and build have different declaring file keys even though packageRootOf gives both the same directory. Once the source entry marks that directory installed, the built entry's helper callee cannot be recognized even though the runtime accepts its shared brand.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/wrappers.ts
- size: function
- cause: installation deduplication keyed by directory instead of resolved entry
- confidence: likely

## An extensionless URL can lose request-time recovery after its initial 404
- where: packages/forge/src/vite/watchRecovery.ts:108 (learn)
- scenario: With quietMs set to Infinity and a silent watcher, request /entry before entry.ts exists, then create entry.ts and request /entry again. The successful load stamps Vite's canonical /entry.ts URL, but the prior miss in unnamed prevents learning /entry because the watcher never sent add. A later request to /entry can keep serving the old transform after an unreported edit even though requesting /entry.ts checks the timestamp.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: negative alias cache invalidated only by the watcher
- confidence: likely

## Files read

packages/forge/src/vite/typedoc/json.ts
packages/forge/src/vite/typedoc/print.ts
packages/forge/src/vite/virtualModules.ts
packages/forge/src/vite/warnNew.ts
packages/forge/src/vite/watchProbe.ts
packages/forge/src/vite/watchRecovery.ts
packages/forge/src/vite/watchServed.ts
packages/forge/src/vite/watchSettle.ts
packages/forge/src/vite/wrappers.ts

<!-- done: 9 findings, files read: 9 -->
