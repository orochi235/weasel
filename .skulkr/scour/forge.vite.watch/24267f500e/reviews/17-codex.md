## TypeDoc links to entry-point modules never reach the href callback
- where: packages/forge/src/vite/typedoc/json.ts:134 (indexProject)
- scenario: A TypeDoc project documents several entry points and resolves a component's `{@link}` to the numeric reflection id of one of those modules. The module branch walks its descendants without recording the module's id. The link renders as code even when the configured href callback could provide a page for that entry point.
- evidence: read
- severity: low
- fix:
- size: line
- cause: module reflections omitted from the link index
- confidence: sure

## A project can borrow component docs from the wrong unversioned unscoped package
- where: packages/forge/src/vite/typedoc/json.ts:136 (indexProject)
- scenario: TypeDoc packages mode documents an unscoped workspace package whose private manifest omits version. Its top-level module is named for the package and contains `Button` from `src/Button.tsx`. A different workspace package serves its own `Button` at the same relative path and has no TypeDoc entry. The module fails both package-name tests, so `packageOf` stays empty and `exportIn` accepts the other package's documentation as the sole suffix match.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/index.ts
- size: design
- cause: package identity inferred from optional version or scope
- confidence: likely

## Request-only recovery never checks SSR modules when they are rendered
- where: packages/forge/src/vite/watchRecovery.ts:264 (watchRecovery)
- scenario: Use the test suite's `server.ssrLoadModule('/data.ts')` flow with `watchRecovery({ quietMs: Infinity })`. After a missed edit to `data.ts`, even a render seconds later uses the cached module. Only client URLs are registered, and the only request-time check is in HTTP middleware. With the sweep disabled no path checks the SSR stamp before Vite serves the cached result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: request-time checks wired only to client HTTP URLs
- confidence: sure

## A newly used URL alias gets a stale response before recovery learns it
- where: packages/forge/src/vite/watchRecovery.ts:193 (weaselWatchRecovery)
- scenario: Serve `/entry.ts`, silently edit it, then wait out watcher latency and request Vite's extensionless `/entry` for the first time with request-only recovery. Vite can reuse the existing transform for the same module id. Recovery checks only known URLs and learns this alias after the response finishes, so the first request gets the old text and only a later request can recover it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias resolution occurs after the response
- confidence: likely

## Late discovery misses a CSS dependency restored with an older timestamp
- where: packages/forge/src/vite/watchServed.ts:90 (depStampOf)
- scenario: Serve `sheet.css` with an inlined `@import './part.css'`, then restore an older copy of `part.css` with a timestamp-preserving copy before the first dependency learning pass. With no watcher event, the restored copy's mtime is earlier than the importer read, so recovery stamps it as if Vite had read those bytes. Later requests and sweeps retain the old inlined CSS until another edit changes the dependency's timestamp.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency baseline inferred from a stat after the write
- confidence: sure

## A later stylesheet variant can hide an edit from first dependency tracking
- where: packages/forge/src/vite/watchServed.ts:182 (servedFiles)
- scenario: In request-only recovery, serve `sheet.css?direct` with an inlined `part.css`, edit `part.css` without an event, then first request the JS-import variant through Vite's absolute `/@fs/` URL. That URL has no recovery mapping yet, so the new transform can replace the shared importer read time before recovery learns the dependency. When it does, it stamps the new mtime as current for both variants, leaving the cached direct stylesheet stale.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: read time shared across separately cached transforms
- confidence: likely

## Closing a dev server while the watch probe is pending leaves its probe directory behind
- where: packages/forge/src/vite/watchProbe.ts:179 (watchProbe)
- scenario: Start a dev server with a silent watcher and shut it down normally before the five-second probe expires. The probe is independent of server shutdown, and both its watcher and timers are unrefed. After shutdown the process can exit before `settle` runs, leaving the `.forge-watch-*` directory and probe file in the cache or project root. If the host stays alive, the obsolete probe can instead log a warning after the server closes.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/plugin.ts
- size: design
- cause: probe lifetime detached from server lifetime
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

<!-- done: 7 findings, files read: 9 -->
