## Links to re-export aliases lose their destination
- where: packages/forge/src/vite/typedoc/json.ts:131 (indexProject)
- scenario: TypeDoc documents a declaration and a named re-export of it through another entry point. An inline link targeting the re-export's ReferenceReflection ID has no exportOf entry, so Forge prints a code label even though the underlying declaration has a reference page.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: reference reflection IDs are skipped without resolving their targets
- confidence: likely

## Postfix array syntax changes the constraint on inferred elements
- where: packages/forge/src/vite/typedoc/print.ts:72 (grouped)
- scenario: A TypeDoc array type with an inferred element constrained to string, as in `T extends (infer U extends string)[] ? U : never`, prints as `T extends infer U extends string[] ? U : never`. The displayed conditional infers the array itself with a string-array constraint instead of inferring a string element.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: postfix grouping omits constrained infer
- confidence: sure

## Inline object types drop wider setter types
- where: packages/forge/src/vite/typedoc/print.ts:101 (memberText)
- scenario: A handle method accepts an inline object with `get size(): number` and `set size(value: number | string)`. Its displayed signature says `{ size: number }`, which hides the setter's support for strings.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: getter and setter signatures collapse to one property type
- confidence: sure

## Displayed method signatures drop const type parameters
- where: packages/forge/src/vite/typedoc/print.ts:128 (typeParameterText)
- scenario: A ref handle declares `set<const T extends readonly string[]>(items: T): T`. TypeDoc marks T as const, but the API panel shows `<T extends readonly string[]>`, which gives callers a different impression of how literal arguments are inferred.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/json.ts
- size: line
- cause: the printer ignores the TypeDoc isConst flag
- confidence: sure

## Request-time recovery replays healthy watcher events
- where: packages/forge/src/vite/watchRecovery.ts:208 (weaselWatchRecovery)
- scenario: Save a module and reload the page before the healthy watcher delivers the change, such as during Forge's write-settle window. The request sees a changed mtime and emits change immediately. The real change arrives shortly afterward and Vite and Forge handle the same save again. Requests should get fresh code, while the notification should give the real event its documented grace period.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the request path bypasses the sweep's watcher grace period
- confidence: sure

## Reusing a recovery plugin across live servers routes recovery to the wrong server
- where: packages/forge/src/vite/watchRecovery.ts:181 (watchRecovery configureServer)
- scenario: A program creates two Vite dev servers using the same plugin array, as with parallel fixtures. Starting the second clears the first server's sweep and assigns the closure's server to the second. Requests handled by the first server's existing middleware can still detect a missed edit, but recovery invalidates the second graph and emits on the second watcher, leaving the first server's cached code stale.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutable recovery state is shared by all servers using the plugin object
- confidence: sure

## The silent watcher warning can promise sweeps disabled by the config
- where: packages/forge/src/vite/watchProbe.ts:126 (warnWhenWatchIsSilent)
- scenario: A Vite config lists Forge before an explicit `watchRecovery({ quietMs: Infinity })`. Forge's fallback plugin appears first, but watchRecovery activates the explicit instance. When the probe fails, its warning reads the inactive fallback's API and tells the developer edits will reach the page within seconds even though recovery only runs on a request.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: probe and recovery select different plugin instances
- confidence: sure

## A throwing watch stopper leaves the probe unsettled and its temp directory behind
- where: packages/forge/src/vite/watchProbe.ts:58 (fileEventsArrive)
- scenario: A supplied WatchDir calls its change callback asynchronously and its returned stop function throws during cleanup. The probe clears both timers and marks itself settled before calling stop. The error escapes the callback, the temp directory remains, and the returned promise can never resolve or reject.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup lets the stopper interrupt settlement
- confidence: sure

## A linked story helper using another Forge installation is indexed as CSF
- where: packages/forge/src/vite/wrappers.ts:41 (createWrapperResolver)
- scenario: A story imports meta from a linked shared helper package. The helper re-exports meta from its nested Forge installation, while the story project resolves its own installation. The runtime recognizes the helper's meta through the shared Symbol.for brand, but the indexer compares the helper's binding against only the story project's installation. It falls back to CSF indexing and can list an ordinary named utility export as a story.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: wrapper recognition assumes a single physical Forge installation
- confidence: sure

## SSR-only modules are invisible to missed-event recovery
- where: packages/forge/src/vite/watchRecovery.ts:218 (watchRecovery load)
- scenario: A Vite dev server renders pages through an SSR entry that imports a template helper used only on the server. After that helper is loaded, save it while the file watcher is silent. The load and transform hooks ignore the SSR environment, so the helper never gets a baseline and the quiet sweep cannot invalidate its cached module. Reloading the page can continue to render the old template.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: modification stamps are recorded only for client modules
- confidence: sure

## Displayed overloads require parameters that have defaults
- where: packages/forge/src/vite/typedoc/print.ts:119 (signatureParts)
- scenario: An exposed method implementation such as `reset(mode = 'soft')` has a TypeDoc defaultValue on the parameter. For a reflection with that defaultValue and no isOptional flag, Forge displays `(mode: string) => void`. A caller reading the API panel would think that `reset()` is invalid.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typedoc/json.ts
- size: line
- cause: optionality is read from flags alone
- confidence: likely

## Template literal types change escaped carriage returns to newlines
- where: packages/forge/src/vite/typedoc/print.ts:56 (templateText)
- scenario: A signature contains a template literal type ending in an escaped carriage return, as when modeling a protocol delimiter. TypeDoc supplies the decoded CR. Forge emits it directly in the displayed template, where TypeScript normalizes a literal CR to LF if the signature is copied back into code.
- evidence: read
- severity: low
- fix:
- size: line
- cause: template literal source escaping omits carriage returns
- confidence: sure

## Files read

packages/forge/src/vite/typedoc/json.ts
packages/forge/src/vite/typedoc/print.ts
packages/forge/src/vite/virtualModules.ts
packages/forge/src/vite/warnNew.ts
packages/forge/src/vite/watchProbe.ts
packages/forge/src/vite/watchRecovery.ts
packages/forge/src/vite/watchSettle.ts
packages/forge/src/vite/wrappers.ts

<!-- done: 12 findings, files read: 8 -->
