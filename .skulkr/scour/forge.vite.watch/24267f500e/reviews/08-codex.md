## Bracketed string property names are printed as computed expressions
- where: packages/forge/src/vite/typedoc/print.ts:112 (nameText)
- scenario: An inline object type with property `"[draft]": boolean` → the printer emits `[draft]: boolean`, which refers to a value named draft instead of the literal string key.
- evidence: read
- severity: low
- size: design
- cause: computed keys inferred from display spelling alone
- confidence: sure

## Setter-only members are documented as readable properties
- where: packages/forge/src/vite/typedoc/print.ts:127 (memberText)
- scenario: An inline type with `set value(input: string)` → the docs render `value: string` and erase the setter-only declaration.
- evidence: read
- severity: low
- size: function
- cause: lone setters fall through to ordinary property printing
- confidence: sure

## A TypeDoc link label containing brackets can break its Markdown link
- where: packages/forge/src/vite/typedoc/print.ts:171 (inlineTag)
- scenario: A comment uses `{@linkplain https://example.com | array[T}` → the generated label has an unmatched opening bracket and the Markdown link fails to render.
- evidence: read
- severity: low
- size: function
- cause: raw label interpolation into Markdown
- confidence: sure

## Recovery retains an unbounded cache of URLs that never identify a module
- where: packages/forge/src/vite/watchRecovery.ts:108 (startRecovery)
- scenario: A long-running dev server receives requests for distinct missing image paths while no files are added → every path is retained in unnamed until an add or shutdown.
- evidence: read
- severity: low
- size: function
- cause: negative lookup cache has no size bound or expiry
- confidence: sure

## A stale URL miss blocks learning an alias after a resolver edit
- where: packages/forge/src/vite/watchRecovery.ts:108 (startRecovery)
- scenario: A request for an extensionless alias initially fails, then a resolver input changes so that the same URL serves an existing module without a file addition → the prior negative entry blocks learning the successful alias, so later requests skip recovery for that URL. With quietMs set to Infinity, the sweep cannot cover the missed check.
- evidence: read
- severity: low
- size: function
- cause: negative lookup invalidation only handles file additions
- confidence: likely

## Recovery continues accepting watcher and middleware callbacks after teardown
- where: packages/forge/src/vite/watchRecovery.ts:150 (startRecovery)
- scenario: A request finishes during server shutdown and its asynchronous alias lookup completes after buildEnd has cleared recovery state → its continuation can repopulate unnamed. The watcher callbacks are also still registered on the watcher after stop returns.
- evidence: read
- severity: low
- size: function
- cause: teardown clears data without disabling callback producers
- confidence: sure

## Removed stylesheet imports remain enrolled in quiet recovery
- where: packages/forge/src/vite/watchServed.ts:93 (servedFiles)
- scenario: A stylesheet imports a partial, is served, and is then edited to remove that import and served again → the old dependency edge and its dependency-only stamp survive. Editing the unused partial during a watcher outage still triggers a synthetic event, and cycling through many partials grows the tracked state for the lifetime of the importer.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency discovery only accumulates edges and stamps
- confidence: sure

## Late dependency discovery misses an imported file already deleted
- where: packages/forge/src/vite/watchServed.ts:102 (servedFiles)
- scenario: Vite serves a stylesheet with an inlined CSS import, then the imported file is deleted silently before the first request check or quiet sweep learns its graph edge → stampDep discards the gone result, so no later check can report the deletion and the parent can keep serving the cached CSS.
- evidence: read
- severity: medium
- size: function
- cause: late dependency enrollment requires a live file
- confidence: sure

## A timestamp-preserving restore can replay a change before the watcher gets its grace period
- where: packages/forge/src/vite/watchRecovery.ts:101 (startRecovery)
- scenario: Restore a served file from a backup that preserves an older modification time and request the module immediately → request recovery sees an old mtime and immediately emits change, even though the real write just happened. When the watcher reports it normally, Vite handles the change a second time.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchServed.ts
- size: function
- cause: request path treats file mtime as event age
- confidence: sure

## TypeDoc references can link to an export but cannot resolve its type
- where: packages/forge/src/vite/typedoc/json.ts:161 (indexProject)
- scenario: A component's props type targets the reflection ID of a re-export → links resolve through exportOf, but the props collector's byId lookup misses that same ID and cannot collect the underlying declaration's props.
- evidence: read
- severity: medium
- size: function
- cause: re-export chains populate only the link index
- confidence: likely

## Polling selected through the environment still triggers the OS watch probe
- where: packages/forge/src/vite/watchProbe.ts:120 (warnWhenWatchIsSilent)
- scenario: On Linux, start Vite with CHOKIDAR_USEPOLLING=1 and no server.watch.usePolling override → Vite's watcher polls, but forge still runs the OS watch probe and can warn that edits will not reach the page when the OS watcher is silent.
- evidence: read
- severity: low
- size: function
- cause: probe checks config rather than the effective watcher backend
- confidence: sure

## macOS servers without usable fsevents skip write settling
- where: packages/forge/src/vite/watchSettle.ts:17 (settledWatch)
- scenario: Install without optional dependencies on macOS and leave server.watch at its defaults → Vite's bundled watcher disables unavailable fsevents and falls back to polling, while settledWatch assumes fsevents and skips write settling. Two closely spaced change notifications can then hit the backend throttle the helper is meant to cover.
- evidence: read
- severity: low
- size: design
- cause: backend detection assumes macOS implies usable fsevents
- confidence: sure

## A linked helper's forge installation is missed when the helper returns a story
- where: packages/forge/src/vite/wrappers.ts:57 (createWrapperResolver)
- scenario: A native story file exports makeStory() from a linked package. That helper calls story through a local barrel re-exporting its own forge installation → the outer callee resolves to the helper implementation, so its forge installation is never registered. Foreign story analysis follows the barrel but cannot identify the linked story binding, and the runtime-branded story is omitted from the index.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts
- size: design
- cause: installation discovery stops at top-level callees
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
<!-- done: 13 findings, files read: 9 -->
