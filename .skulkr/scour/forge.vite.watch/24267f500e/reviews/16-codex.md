## TypeDoc link labels corrupt code spans that contain a backtick
- where: packages/forge/src/vite/typedoc/print.ts:204 (labelText)
- scenario: A TypeDoc link with a Markdown label such as "the double-backtick code span containing a backtick" (source label ``a`b``) arrives with those delimiters in its text. The single-backtick regexp escapes the first delimiter and mistakes the embedded backtick for the end of the span. The panel renders only "a" as code and exposes delimiter characters instead of displaying the complete code label.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: design
- cause: link labels and the inline parser only recognize single-backtick spans
- confidence: sure

## Closing a server leaves its outstanding default watch probe running
- where: packages/forge/src/vite/watchProbe.ts:180 (watchProbe)
- scenario: Start a Vite server on a filesystem where the default probe receives no events, then close or restart it within five seconds. The probe's private filesystem watcher and rewrite interval continue running in the old cache directory until the deadline, then the old server logs a warning after shutdown. Closing should stop the old server's probe and suppress its eventual warning.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the probe has no server lifecycle cancellation
- confidence: sure

## A read-only cache on another device prevents probing the writable project filesystem
- where: packages/forge/src/vite/watchProbe.ts:137 (probeDirOf)
- scenario: A server sets `cacheDir` to a path under a read-only volume on a different device and has a writable project root. If the cache directory does not yet exist, the probe attempts to create it before deciding which device is in use. The mkdir failure produces a generic check failure and the one-shot probe never checks the project root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache creation precedes the filesystem suitability check
- confidence: sure

## Serving an edited CSS dependency directly can hide its stale importer
- where: packages/forge/src/vite/watchServed.ts:197 (servedFiles.pulledIn)
- scenario: With request-only recovery, request a stylesheet containing `@import './part.css'` once, edit `part.css` without a watcher event, and request `part.css` directly before requesting the importer again. The direct transform stamps the new mtime. When the importer first learns its dependencies, the existing stamp skips the comparison with the importer's older read time. The importer can keep serving the old inlined CSS even after the latency has elapsed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a dependency's direct transform stamp stands in for the importer's read
- confidence: sure

## Request-time recovery confuses modules selected by URL query
- where: packages/forge/src/vite/watchRecovery.ts:66 (requestPathOf)
- scenario: A Vite resolver uses `?theme=light` and `?theme=dark` to map one URL pathname to two separate local files. Request both, then edit the first file without a watcher event with `quietMs: Infinity`. Both transform stamps use one pathname key and the second request overwrites the first file's mapping. A new request for the light theme checks the dark source and can return stale light output.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: query removal collapses distinct module identities
- confidence: sure

## Reusing the same recovery plugin instance twice leaves its first timer running
- where: packages/forge/src/vite/watchRecovery.ts:238 (watchRecovery.configureServer)
- scenario: Compose Vite plugin arrays that both include the same `watchRecovery()` instance. Both configure hooks pass the comparison with `self` and install middleware, listeners and a sweep timer. The second recovery replaces the first in the environment map, so closing the server stops only the last recovery and leaves the first timer retaining the old server.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate selection by identity without idempotent setup
- confidence: likely

## Failed loads keep their pending stamps beyond the stated expiry
- where: packages/forge/src/vite/watchServed.ts:26 (pendingReads.set)
- scenario: A Vite load plugin throws for source modules after recovery's pre-load hook, as in the no-transform case covered by the stamp tests. If the editor leaves that failed page idle, the saved module IDs and stamps remain for the life of the server. The one-minute expiry runs only inside a subsequent `set`, so a large failed batch is retained indefinitely while idle.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: pending-read expiry is tied to another load
- confidence: sure

## Request-time recovery replays edits before a configured polling watcher can report them
- where: packages/forge/src/vite/watchRecovery.ts:157 (startRecovery.check)
- scenario: Configure Vite with `server.watch: { usePolling: true, interval: 1000 }` and request a previously served module just over 500 ms after editing it immediately after a poll. Recovery emits a synthetic change while the healthy polling watcher is still within its configured interval. When that watcher polls and sees the same edit, it emits another change, so Vite and Forge can handle one save twice and the first warning incorrectly attributes it to a missed event.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: the fixed replay latency ignores the watcher's detection interval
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

<!-- done: 8 findings, files read: 9 -->
