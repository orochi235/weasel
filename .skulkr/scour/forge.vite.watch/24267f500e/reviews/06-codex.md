## Bracketed string property names are emitted as computed keys
- where: packages/forge/src/vite/typedoc/print.ts:112 (nameText)
- scenario: An exported options type declares the quoted property '[draft]'. Its reflection name is [draft], which prints as [draft]: boolean and names a computed key instead of the literal property.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/json.ts
- size: design
- cause: computed keys inferred from string delimiters
- confidence: likely

## Setter-only properties are documented as readable
- where: packages/forge/src/vite/typedoc/print.ts:128 (memberText)
- scenario: An inline type declares only set value(input: string). The printer emits value: string, promising that reading value yields a string even when the implementation has no getter and returns undefined.
- evidence: read
- severity: medium
- size: function
- cause: setter-only accessor flattened to a data property
- confidence: sure

## Unmatched request URLs accumulate for the life of the server
- where: packages/forge/src/vite/watchRecovery.ts:107 (learn)
- scenario: A running dev server receives GETs for distinct missing asset paths, such as changing generated asset names during previews. Each finished request retains its URL in unnamed. Edits to existing files never clear the set, and there is no size or age limit.
- evidence: read
- severity: medium
- size: function
- cause: unbounded negative URL cache
- confidence: sure

## A cached alias miss survives the first successful transform
- where: packages/forge/src/vite/watchRecovery.ts:108 (learn)
- scenario: Visit /entry before an existing entry.ts can transform successfully, then fix its invalid source and load /entry again. If the failed request found no module with a file, the negative lookup blocks learning /entry even after the successful response stamps /entry.ts. A request-only recovery server then serves a later missed edit through /entry without checking the file.
- evidence: read
- severity: low
- size: function
- cause: alias misses survive successful loads
- confidence: likely

## Recovery retains its watcher callbacks after teardown
- where: packages/forge/src/vite/watchRecovery.ts:150 (stop)
- scenario: A server integration retains its watcher after closing the plugin environment. The three callbacks registered in startRecovery still retain the recovery state and run on later watcher emissions. Clearing the maps and timers leaves those callbacks attached.
- evidence: read
- severity: low
- size: function
- cause: watcher registrations have no matching removal
- confidence: sure

## A dependency deleted before discovery never receives a recovered unlink
- where: packages/forge/src/vite/watchServed.ts:102 (stampDep)
- scenario: Serve CSS that inlines an @import, then delete the imported stylesheet with no watcher event before its first dependency check. Vite's graph still names the deleted file, but stampDep refuses to track a gone file. Both requests and sweeps then skip its unlink and leave the inlined CSS cached.
- evidence: read
- severity: medium
- size: function
- cause: first dependency stamp requires the file to exist
- confidence: sure

## Former dependencies keep triggering recovered updates
- where: packages/forge/src/vite/watchServed.ts:99 (stampDep)
- scenario: Serve a stylesheet with an @import and let recovery learn it, then remove the import and serve the new stylesheet. The former dependency remains stamped and associated with the importer. A later edit to it with no watcher event still emits a recovered change and the server continues checking the path.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchRecovery.ts
- size: design
- cause: dependency tracking only adds graph edges
- confidence: sure

## A newly changed file can inherit an earlier missed-event deadline
- where: packages/forge/src/vite/watchServed.ts:136 (sweep)
- scenario: A quiet check detects a missed save and schedules a recheck in 500 ms. Save the same file again just before that recheck, while the watcher is still settling the second write. The recheck replays the second save immediately using the first save's deadline, and its real watcher event can follow.
- evidence: read
- severity: medium
- size: function
- cause: suspicion timestamp keyed only by path
- confidence: sure

## A request can replay a deletion before the watcher's grace period
- where: packages/forge/src/vite/watchRecovery.ts:101 (check)
- scenario: Delete a served file and request its URL before the native watcher reports the unlink. The request path immediately emits a synthetic unlink and the native unlink can follow. The quiet sweep waits 500 ms for the same deletion, and the recovery option promises a grace period for changes found by either path.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: request grace check only covers changes with an mtime
- confidence: sure

## A defaulted parameter before a required parameter loses its undefined input
- where: packages/forge/src/vite/typedoc/print.ts:150 (signatureParts)
- scenario: TypeDoc documents a callback declared with the parameters retries = 3, label: string. The displayed signature requires retries: number, but callers can supply undefined to select the default while still supplying label.
- evidence: read
- severity: medium
- size: function
- cause: defaults represented only by trailing optional markers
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
