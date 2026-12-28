## The file-event probe can exit before returning an answer
- where: packages/forge/src/vite/watchProbe.ts:104 (fileEventsArrive)
- scenario: A standalone Node diagnostic awaits the exported probe with its normal five-second timeout and no other active handles. The FS watcher, rewrite interval and deadline are all unreferenced, so Node can exit before either answer and before removal of the probe directory.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all handles that settle the public promise are unreferenced
- confidence: sure

## A pending probe can keep running after its dev server closes
- where: packages/forge/src/vite/watchProbe.ts:151 (warnWhenWatchIsSilent)
- scenario: A Vite server on a silent filesystem starts and closes before the five-second probe deadline. In a process that stays alive, the watcher and rewrite interval keep writing after close, and the closed server's logger can then emit the warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: probe lifetime detached from server teardown
- confidence: sure

## First request through a module alias can serve a stale transform
- where: packages/forge/src/vite/watchRecovery.ts:193 (startRecovery)
- scenario: With request-only recovery enabled, first serve `/entry.ts`, then edit it without a watcher event and wait out the watcher latency. Request the same module for the first time as `/entry`, which Vite resolves to the existing module. Recovery checks only known URL aliases before serving, so Vite can return the old cached transform or a 304. The finish callback learns the alias only after that response.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: URL resolution comes after freshness checking
- confidence: likely

## A newer stylesheet variant can hide a missed edit from an older variant
- where: packages/forge/src/vite/watchServed.ts:182 (servedFiles)
- scenario: Serve `sheet.css` with an inlined `@import './tokens.css'`, edit `tokens.css` without an event before recovery learns the import, then make the first request for `sheet.css?inline`. The later transform replaces the file-wide read time. The first stamp for `tokens.css` then accepts the new mtime as the baseline for both variants, leaving the original cached stylesheet stale.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency baseline shared across transforms with distinct read times
- confidence: likely

## Removing a CSS import forgets a deleted stylesheet that was also served directly
- where: packages/forge/src/vite/watchServed.ts:172 (servedFiles)
- scenario: Serve `tokens.css` on its own and inlined in `sheet.css`. Delete `tokens.css` and let recovery handle the deletion. Edit `sheet.css` to remove the import and serve it again. When recovery learns the new dependencies, it drops the directly served stylesheet and its URL along with the obsolete dependency. Recreating `tokens.css` without a watcher event no longer causes recovery to replay its add.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the deletion marker discards direct-module ownership
- confidence: sure

## TypeDoc links to module pages lose their destinations
- where: packages/forge/src/vite/typedoc/json.ts:136 (indexProject)
- scenario: A prop comment links to a TypeDoc subpath module. The site gives the module a reference page through `scripts/lib/reference/project.ts`, and TypeDoc supplies its reflection ID. Forge descends into that module without indexing its ID, so the prop panel renders the module name as code without the available link.
- evidence: read
- severity: low
- fix: apps/forge/vite.config.ts
- size: function
- cause: intermediate module reflections skipped during indexing
- confidence: sure

## Forge links to namespace pages the reference site does not generate
- where: packages/forge/src/vite/typedoc/json.ts:145 (indexProject)
- scenario: A prop comment links to an exported namespace itself. Forge supplies its name to the site href callback, which builds a symbol URL, but `scripts/lib/reference/project.ts` lists only the namespace's qualified members. Clicking the link opens a missing reference symbol.
- evidence: read
- severity: low
- fix:
- size: line
- cause: namespace target treated as a reference symbol
- confidence: sure

## Recovery can replay a save the watcher is deliberately holding
- where: packages/forge/src/vite/watchRecovery.ts:157 (startRecovery)
- scenario: Set Vite's supported `server.watch.awaitWriteFinish: true` and enable watch recovery. Chokidar then waits 2000 ms for stability. Re-request a served module 700 ms after a save. Recovery uses a fixed 500 ms latency and reports a missed event, then the real event arrives and Vite handles the same save a second time. The early replay can also serve an incomplete write that the watch setting was meant to hold.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: hard-coded recovery grace ignores configured watcher settling
- confidence: sure

## Printing a conditional infer constraint drops required parentheses
- where: packages/forge/src/vite/typedoc/print.ts:8 (typeText)
- scenario: Document a method overload that uses a type such as `T extends [infer V extends (Mode extends 'text' ? string : number)] ? V : never`. TypeDoc serializes the constraint as a conditional. Forge emits `infer V extends Mode extends 'text' ? string : number` inside the tuple, which TypeScript cannot parse there as that constraint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: infer constraint printed without conditional grouping
- confidence: sure

## FSEvents detection ignores Chokidar's watcher limit
- where: packages/forge/src/vite/watchSettle.ts:35 (watchBackend)
- scenario: A macOS process already has 128 FSEvents watcher entries in Vite's bundled Chokidar and starts another Vite server with default watch settings. Chokidar's `canUse()` rejects FSEvents at that limit and defaults the new watcher to polling. Forge still says FSEvents because the module loads, skips write settling and runs an OS-event probe for a polling server.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchProbe.ts
- size: design
- cause: backend detection models module availability without Chokidar capacity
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

<!-- done: 10 findings, files read: 9 -->
