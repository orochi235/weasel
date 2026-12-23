## A defaulted parameter before a required one loses its accepted undefined argument
- where: packages/forge/src/vite/typedoc/print.ts:149 (signatureParts)
- scenario: TypeDoc documents `function render(label = 'Untitled', count: number)` with a string type and a default for label. The panel prints `(label: string, count: number)`, which rejects the valid call `render(undefined, 3)`. The first slot is required but accepts both string and undefined.
- evidence: read
- severity: low
- size: function
- cause: default affects only the optional marker
- confidence: sure

## Bracketed string property names are printed as computed expressions
- where: packages/forge/src/vite/typedoc/print.ts:110 (nameText)
- scenario: A documented options type contains a literal property such as `'[draft]': boolean`. With that property name in TypeDoc JSON, the panel emits `[draft]: boolean`, which refers to a variable and can name a different property or fail to compile.
- evidence: read
- severity: low
- size: function
- cause: computed property detection uses delimiters alone
- confidence: sure

## Plain TypeDoc link labels can break the Markdown link
- where: packages/forge/src/vite/typedoc/print.ts:172 (inlineTag)
- scenario: A resolved comment link with a plain label such as `{@linkplain render | Render [preview}` produces `[Render [preview](...)`. The unmatched opening bracket prevents the intended link from rendering. The label needs escaping before it is placed in Markdown link syntax.
- evidence: read
- severity: low
- size: function
- cause: link text inserted as raw Markdown
- confidence: sure

## Recovery misses a stylesheet dependency deleted before it is first checked
- where: packages/forge/src/vite/watchServed.ts:93 (stampDep)
- scenario: Vite serves `sheet.css` with a bundled `@import './part.css'`, then `part.css` is deleted without an event before the first subsequent request or sweep. Recovery learns the graph edge but refuses to stamp the dependency because its current time is `gone`. Both request checks and sweeps then have no stamp from which to detect the deletion, leaving the old bundled CSS cached.
- evidence: read
- severity: medium
- size: function
- cause: first observation of a missing dependency is discarded
- confidence: sure

## Removed imports remain in recovery's watch set
- where: packages/forge/src/vite/watchServed.ts:93 (stampDep)
- scenario: While working on a stylesheet, replace one existing `@import` with another and let Vite retransform it. Recovery only adds dependency edges and stamps. It keeps checking and can replay edits to the former dependency even though the refreshed module graph no longer imports it. Repeating this with different imports grows the sets and per-sweep filesystem work for the life of the server.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts, packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency tracking is append-only
- confidence: sure

## A cached miss can prevent recovery for a newly valid extensionless URL
- where: packages/forge/src/vite/watchRecovery.ts:107 (learn)
- scenario: Request an extensionless entry before it exists, then create its backing file while file events are silent. A later request can serve the entry and stamp its canonical URL, but the alias lookup still skips the extensionless URL because its earlier miss is cached until a real add event. With the documented `quietMs: Infinity` setting, subsequent requests through that alias can keep serving stale text after a missed edit.
- evidence: read
- severity: medium
- size: function
- cause: negative URL cache depends on the watcher being functional
- confidence: sure

## Unmatched requests accumulate for the life of a quiet server
- where: packages/forge/src/vite/watchRecovery.ts:44 (startRecovery)
- scenario: During a long dev session, visit changing client-side routes or request distinct static resources. Each distinct GET path with no module is inserted into `unnamed` after the response. File changes and unlinks cannot evict it, so a session without add events can retain every such URL until shutdown.
- evidence: read
- severity: low
- size: function
- cause: unbounded negative URL cache
- confidence: sure

## A future file timestamp delays request recovery beyond its grace interval
- where: packages/forge/src/vite/watchRecovery.ts:101 (check)
- scenario: A workspace on a shared filesystem receives a replacement file whose modification timestamp is ahead of the dev machine's clock. If the event is missed and `quietMs: Infinity` is set, even repeated requests for minutes leave the old transform cached until local time passes the file timestamp plus 500 ms. The documented grace interval is half a second, regardless of the writer's clock.
- evidence: read
- severity: low
- size: function
- cause: request grace period uses filesystem time instead of observation time
- confidence: sure

## Recovery keeps its watcher callbacks after stopping
- where: packages/forge/src/vite/watchRecovery.ts:115 (startRecovery)
- scenario: Close a Vite server and retain its server object in a dev harness. Recovery clears its timers and maps, but leaves anonymous add, change and unlink listeners attached to its watcher. The callbacks retain the recovery state and still run if a watcher event is emitted after the build-end cleanup. In-flight URL lookups can also write to `unnamed` after it has been cleared.
- evidence: read
- severity: low
- size: function
- cause: teardown clears data without detaching or guarding callbacks
- confidence: sure

## The watch probe tests the temporary filesystem instead of the workspace
- where: packages/forge/src/vite/watchProbe.ts:45 (fileEventsArrive)
- scenario: Run the dev server against a workspace on a mounted volume where file events are silent while the system temp directory is on a working local volume. The temp write reports successfully, so the server suppresses its watch warning even though edits in the workspace do not arrive.
- evidence: read
- severity: medium
- size: design
- cause: probe path is unrelated to the watched workspace
- confidence: sure

## A linked installation's story helper is missed if only the helper's result is imported
- where: packages/forge/src/vite/wrappers.ts:54 (createWrapperResolver)
- scenario: A story file uses its local forge's `meta` and re-exports a story value from a linked package. That package builds the value with `story` imported through its own local barrel, which re-exports from the linked package's separate forge installation. The top-level callee loop never sees the barrel's wrapper because the story file re-exports the result. During foreign-story analysis, `wrappersIn` follows the barrel but only checks the already populated `own` map, so the branded runtime story is missing from the index.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/wrappers.ts, packages/forge/src/vite/foreignStories.ts
- size: design
- cause: secondary installation discovery only runs for top-level callees
- confidence: sure

## A request replays a deletion before the watcher's grace interval expires
- where: packages/forge/src/vite/watchRecovery.ts:97 (check)
- scenario: Delete a served module and refresh while the normal watcher is still delivering the unlink event. The middleware synchronously emits its own unlink because the age check applies only to changes. The real unlink then enters Vite as well, despite the plugin option's promise to wait half a second before replay to avoid duplicate events.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts, packages/forge/src/vite/watchServed.ts
- size: function
- cause: request path bypasses grace-period tracking for deletions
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

<!-- done: 12 findings, files read: 9 -->
