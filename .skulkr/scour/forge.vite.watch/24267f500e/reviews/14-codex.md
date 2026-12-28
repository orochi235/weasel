## An unversioned unscoped package can supply another package's component docs
- where: packages/forge/src/vite/typedoc/json.ts:136 (indexProject)
- scenario: Generate TypeDoc JSON in packages mode for an unscoped package named widgets with version metadata omitted. A consumer asks for docs for its own Button in src/Button.tsx, while the JSON only documents widgets' Button at that same package-relative path. The top-level widgets module does not populate packageOf, so exportIn accepts the sole suffix match and displays the other package's docs. Identifying widgets as the documented package would let exportIn reject the match.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/index.ts
- size: design
- cause: package ownership inferred only from version metadata or scoped names
- confidence: likely

## A default before a required tuple rest element is printed as omittable
- where: packages/forge/src/vite/typedoc/print.ts:153 (signatureParts)
- scenario: TypeDoc documents a handle method implemented as set(mode: string = 'auto', ...args: [id: number]): void. The caller must pass a mode or an explicit undefined before the id. The method signature is printed with mode?: string because the entire rest parameter is skipped when computing the last required position. The signature should show mode: string | undefined in that position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rest parameters assumed to have no required arguments
- confidence: sure

## Comment links to documented modules lose their destinations
- where: packages/forge/src/vite/typedoc/json.ts:134 (indexProject)
- scenario: A prop comment links to a documented TypeDoc module by reflection ID and the consumer provides a page URL for that module. The module branch descends into its children without recording the module ID. The comment printer never calls the URL callback for that target, so the page displays the module name without a link.
- evidence: read
- severity: low
- fix:
- size: line
- cause: module reflections skipped in the link index
- confidence: sure

## Setting the sweep interval to Infinity disables recovery for SSR-only modules
- where: packages/forge/src/vite/watchRecovery.ts:266 (watchRecovery)
- scenario: Run a Vite SSR app with watchRecovery({ quietMs: Infinity }), render a route that imports a server-only helper, then edit the helper with no watcher event. Subsequent HTTP requests render through Vite's SSR runner. Recovery checks only URLs associated with client modules, and there is no sweep, so the runner can keep serving its cached helper indefinitely. The option promises checks as files are served.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: request-driven checks are wired only to client module URLs
- confidence: sure

## An inaccessible cache directory prevents probing a writable source root
- where: packages/forge/src/vite/watchProbe.ts:139 (probeDirOf)
- scenario: Use watchProbe on a Vite server whose root is writable but whose cacheDir points to an unwritable separate volume, for instance with dependency optimization disabled and a shared cache mount. The mkdir or stat of cacheDir throws before the probe can check the source filesystem. The configuration warning says the watch could not be checked even though the probe could write in the root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache directory inspection is required before using the source root
- confidence: sure

## Closing a dev server leaves its startup watch probe running
- where: packages/forge/src/vite/watchProbe.ts:180 (watchProbe)
- scenario: Start a dev server with watchProbe while file events are stalled, then immediately close or restart it. The old server's probe has no cancellation path, so it keeps its watch and rewrites its probe file until the five-second deadline, when it can log a stale warning about the server that closed. Closing the server should release the probe and suppress its warning.
- evidence: read
- severity: low
- fix:
- size: design
- cause: probe lifetime is independent of server teardown
- confidence: sure

## An asynchronous watcher failure can leave a long-running probe pending forever
- where: packages/forge/src/vite/watchProbe.ts:38 (watchDir)
- scenario: Use fileEventsArrive with the documented Infinity deadline and a probe filesystem whose native watcher starts but later emits a terminal error while probe writes still succeed. The error handler ignores the failure, leaving no watcher capable of answering and no deadline. The probe keeps rewriting its file and never cleans up. A watcher that fails after startup should settle and release the probe, as a synchronous startup failure does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: asynchronous watcher errors discarded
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
