## Renamed TypeDoc re-exports are omitted from component lookup
- where: packages/forge/src/vite/typedoc/json.ts:149 (indexProject)
- scenario: A TypeDoc project includes a component named `Button` and a public `export { Button as PrimaryButton }` serialized as a reference. A component lookup under `PrimaryButton` cannot find it even with a matching source because `index.exports` contains only the declaration named `Button`. Linking the reference ID to the declaration does not make the alias visible to the name lookup in `exportIn`.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/index.ts
- size: design
- cause: re-export aliases are indexed only by ID
- confidence: likely

## A string key that looks computed changes meaning in the printed type
- where: packages/forge/src/vite/typedoc/print.ts:117 (nameText)
- scenario: A prop type contains `{ '[primary]': string }`. The printer emits `{ [primary]: string }`, which requires a value named `primary` and can name a different key. The source spelling should be preserved for string keys. The printer's comment identifies the ambiguity in TypeDoc JSON, so a fix needs source information or a richer representation.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/json.ts
- size: design
- cause: string and computed keys share a serialized name
- confidence: sure

## A standalone probe can exit before it answers or removes its directory
- where: packages/forge/src/vite/watchProbe.ts:104 (fileEventsArrive)
- scenario: A Node diagnostic script uses top-level `await fileEventsArrive()` with no other active handles. The filesystem watch, rewrite interval, and deadline are all unreferenced. Node can exit with the await unsettled and the temporary directory still present. The standalone call should get its answer and complete cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all probe handles are unreferenced
- confidence: sure

## Passing the documented probe explicitly switches to the temp filesystem
- where: packages/forge/src/vite/watchProbe.ts:154 (warnWhenWatchIsSilent)
- scenario: On a dev server rooted on a mounted filesystem, `watchProbe({ probe: fileEventsArrive })` tests the OS temp filesystem even though the plugin documents this function as its default. It can report healthy events from temp while the project mount misses them. The warning also treats this exact callback as the built-in probe.
- evidence: read
- severity: low
- fix:
- size: line
- cause: built-in callback identity is checked only for warning text
- confidence: sure

## A pre-load plugin can prevent recovery from tracking a file
- where: packages/forge/src/vite/watchRecovery.ts:244 (watchRecovery load hook)
- scenario: An earlier Vite plugin with a pre-ordered load hook reads a real source file and returns its code, such as a custom loader for Markdown. Vite stops calling load hooks after that result. Recovery reaches transform without a pending read and never stamps the module, leaving edits missed by the watcher undiscoverable in both requests and sweeps.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tracking depends on a short-circuiting load hook
- confidence: sure

## Request-only recovery leaves server-rendered modules stale
- where: packages/forge/src/vite/watchRecovery.ts:261 (watchRecovery transform hook)
- scenario: With the documented `watchRecovery({ quietMs: Infinity })`, an SSR page loads a module through `server.ssrLoadModule('/data.ts')`, then an edit goes unreported. Subsequent renders can keep the cached value. Sweeps are off, and the only request check is client URL middleware, which the SSR module load never traverses.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: request checks run only in client middleware
- confidence: sure

## Recovery replays changes while a configured write-settle delay is still running
- where: packages/forge/src/vite/watchServed.ts:6 (WATCH_LATENCY_MS)
- scenario: A project uses Vite's `server.watch.awaitWriteFinish: true`, which chokidar gives a two-second stability threshold. After a normal save, a module request at one second replays a synthetic change, and the working watcher later reports the same save. A write still being assembled can therefore be served early, and one save can cause two updates.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: fixed latency ignores configured watcher delays
- confidence: sure

## Learning dependencies can forget imports from an invalidated stylesheet variant
- where: packages/forge/src/vite/watchRecovery.ts:51 (pulledInBy)
- scenario: Vite has served a CSS file both as a JS import and as a direct stylesheet. A change invalidates both variants, and one variant finishes a transform with a different set of asset imports, for example when a CSS plugin branches on the direct request. Dependency learning replaces the entire file's dependency set from only the finished variant, dropping the other variant's still-relevant imports. A missed edit to one of those dependencies can go unrecovered until that variant transforms again.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: partial module snapshots replace the file-wide dependency set
- confidence: likely

## The first look at a CSS dependency can accept a missed edit as already served
- where: packages/forge/src/vite/watchServed.ts:93 (depStampOf)
- scenario: Vite serves `sheet.css` with an inlined `@import './part.css'` and recovery has not learned the dependency yet. Before the first sweep or repeat request, a copy with preserved timestamps replaces `part.css` with different contents and an older mtime. Recovery adopts that mtime as its initial stamp because it predates the importer read. Later checks see no discrepancy and keep serving the old inlined CSS.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: a post-transform stat assumes older timestamps predate the read
- confidence: sure

## Closing a dev server leaves its startup watch probe running
- where: packages/forge/src/vite/watchProbe.ts:179 (watchProbe configureServer hook)
- scenario: A middleware-mode dev server is restarted or closed just after startup on a volume whose events are silent. The old probe keeps its filesystem watch and rewrite interval until the five-second deadline. It can also log about the closed server after a replacement has started its own probe. Closing the old server should cancel its probe and clean up its directory.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/plugin.ts
- size: design
- cause: probe lifetime is detached from server teardown
- confidence: sure

## Dropping an import forgets that a deleted dependency was also served directly
- where: packages/forge/src/vite/watchServed.ts:170 (servedFiles setDeps)
- scenario: A browser loads `part.css` directly, and `sheet.css` also inlines it. Recovery handles the deletion of `part.css`, replacing its module stamps with `'gone'`. While it is missing, the user removes the import from `sheet.css`. Relearning that sheet's dependencies drops the tombstone even though Vite had served `part.css` independently. If the file is recreated without an event, the sweep cannot push its return to the page.
- evidence: read
- severity: low
- fix:
- size: design
- cause: deletion tombstones discard direct-module ownership
- confidence: sure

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
<!-- done: 11 findings, files read: 9 -->
