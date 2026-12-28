## Partial retransforms drop dependencies still used by another module variant
- where: packages/forge/src/vite/watchRecovery.ts:47 (pulledInBy)
- scenario: Serve a stylesheet with an inlined `@import` in multiple environments or URL variants. Invalidate the file and retransform only a variant that pulls in no stylesheet, such as its raw-text variant. During the next sweep, the finished raw transform contributes an empty set while the invalidated CSS transform is skipped. Its imported file is dropped from recovery even though a page still uses the old CSS transform and may need an update when the imported file changes.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: file-wide dependency replacement from a partial set of module transforms
- confidence: likely

## A raw stylesheet request can hide a missed edit to its inlined dependency
- where: packages/forge/src/vite/watchServed.ts:182 (stamp)
- scenario: Serve `sheet.css` with `@import './part.css'`, edit `part.css` without a watcher event, and have the server-side module runner import `sheet.css?raw` before the first sweep learns the CSS import. The server-side read bypasses HTTP recovery and replaces the file-wide read time. The first sweep uses that newer time to stamp `part.css` as current even though the served CSS still contains its old text.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency baseline shared across module variants
- confidence: sure

## The default watch probe cannot check a read-only cache directory
- where: packages/forge/src/vite/watchProbe.ts:137 (probeDirOf)
- scenario: Point Vite's cache at an existing read-only cache directory while serving a writable workspace. The probe selects the cache if it is on the same device, or aborts if creating or statting it throws. The warning then says the check could not run, even though the source root can host the probe on the relevant filesystem.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache directory failure has no root fallback
- confidence: sure

## A standalone stylesheet load hides a missed edit to the same stylesheet inlined elsewhere
- where: packages/forge/src/vite/watchServed.ts:197 (pulledIn)
- scenario: Serve `sheet.css` with `@import './part.css'`. Before the first quiet sweep, save `part.css` without an event and load its URL directly. That standalone load sees the new content and stamps the file. The sweep then learns the inline dependency but skips stamping it because it already has a stamp. The old copy in `sheet.css` is never refreshed.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: standalone stamps suppress inline dependency baselines
- confidence: sure

## Request-only recovery never checks modules served through Vite's server-side loader
- where: packages/forge/src/vite/watchRecovery.ts:187 (startRecovery)
- scenario: Use `watchRecovery({ quietMs: Infinity })` in an SSR dev server. Load a module through `server.ssrLoadModule`, edit its source without a watcher event, and render another request through the same loader. The SSR cache can keep returning the old module because the recovery check runs only for known client URLs and the server has no sweep.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: request checks cover only the client HTTP module path
- confidence: sure

## A preserved modification time can cause a second event for a healthy watch
- where: packages/forge/src/vite/watchServed.ts:67 (provesAge)
- scenario: Restore a previously modified source file using `cp -p` or rename an older saved copy over it, then request its module before the genuine event arrives. Its old modification time makes recovery replay the change immediately. The genuine event is processed when it arrives, so Vite and watcher listeners handle the same replacement twice.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: source modification time treated as the age of a replacement
- confidence: sure

## A TypeDoc link to an entry-point module never reaches the href callback
- where: packages/forge/src/vite/typedoc/json.ts:134 (indexProject)
- scenario: Generate TypeDoc for multiple entry points and use a comment link targeting one of the named entry-point modules. TypeDoc supplies the module reflection's numeric ID. The module branch walks its children without registering the module ID, so Forge renders the label as code even when the caller can supply a URL for the entry point.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/print.ts
- size: function
- cause: module reflections omitted from the link index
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
