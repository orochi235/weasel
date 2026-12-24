## A setter-only member is printed as readable
- where: packages/forge/src/vite/typedoc/print.ts:121 (memberText)
- scenario: TypeDoc describes an inline member declared as set value(input: string). The printer shows value: string, promising a readable string even though reading that member returns undefined. The rendered type should preserve the setter.
- evidence: read
- severity: low
- size: line
- cause: accessor collapsed into a property
- confidence: sure

## A silently recreated module stays outside recovery after a missed deletion
- where: packages/forge/src/vite/watchRecovery.ts:55 (startRecovery)
- scenario: With the OS watcher silent, serve a directly requested module, delete it, and let recovery emit unlink. Recreate it while the watcher remains silent. Recovery has dropped both the stamp and the request URL, so sweeps cannot detect the recreation and notify the open page. Tracking the deleted path would let recovery replay the missing add.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: deletion discards the recovery baseline
- confidence: sure

## Former dependencies remain in the sweep after their imports are removed
- where: packages/forge/src/vite/watchServed.ts:93 (servedFiles)
- scenario: Serve a stylesheet that imports a partial, then remove that import and serve the updated stylesheet. The partial remains in the stamp map and the stylesheet's dependency set. If the old partial later changes without an event, recovery warns and emits an update for a file the stylesheet no longer uses. Repeating the import and removal with different partials grows the retained sets.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency tracking only adds edges
- confidence: sure

## Negative URL lookups grow the recovery cache
- where: packages/forge/src/vite/watchRecovery.ts:107 (startRecovery)
- scenario: A long-running dev server receives requests for changing application routes or missing asset names. Each distinct GET path that resolves to no module is retained in unnamed. In an established project, regular saves produce change events and never clear this set, so every such URL remains until a file is added or the server closes.
- evidence: read
- severity: low
- size: function
- cause: unbounded negative URL cache
- confidence: sure

## A failed extensionless request can prevent alias recovery after a silent file addition
- where: packages/forge/src/vite/watchRecovery.ts:108 (startRecovery)
- scenario: With quietMs set to Infinity, request /entry before entry.ts exists, then create entry.ts while the watcher is silent. After Vite serves /entry, the earlier negative lookup can still block learning that alias. Subsequent requests to /entry then skip the file check even after an unreported edit is old enough to replay.
- evidence: read
- severity: low
- size: function
- cause: negative cache invalidated only by delivered adds
- confidence: likely

## A watch callback can settle the probe before it tests its write
- where: packages/forge/src/vite/watchProbe.ts:81 (fileEventsArrive)
- scenario: Supply a WatchDir adapter that immediately reports an initial directory notification during subscription. The probe resolves true, removes its temporary directory, and then tries to write into the removed directory. The resulting failure is ignored because the promise has settled. The probe should report an event caused after its test write.
- evidence: read
- severity: low
- size: function
- cause: notification accepted before the probe write
- confidence: sure

## An explicit argument of undefined disappears from a defaulted parameter's printed type
- where: packages/forge/src/vite/typedoc/print.ts:149 (signatureParts)
- scenario: A documented signature comes from function pick(mode = 'all', limit: number). TypeScript accepts pick(undefined, 10) to use the default. Because a required parameter follows mode, the formatter prints it as required and leaves its type as string, dropping the accepted undefined argument.
- evidence: read
- severity: low
- size: function
- cause: default only represented through trailing optionality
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
<!-- done: 7 findings, files read: 9 -->
