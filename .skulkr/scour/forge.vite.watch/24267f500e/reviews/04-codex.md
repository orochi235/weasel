## Quoted property names print as invalid TypeScript
- where: packages/forge/src/vite/typedoc/print.ts:100 (memberText)
- scenario: Document a property typed as `{ "aria-label": string }`. TypeDoc supplies the name `aria-label` and the panel prints `{ aria-label: string }`, which is invalid TypeScript. String-named methods and accessors use the same unescaped interpolation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: property names are interpolated without quoting
- confidence: sure

## Template literal types change carriage returns to line feeds
- where: packages/forge/src/vite/typedoc/print.ts:56 (templateText)
- scenario: Document a callback accepting a template literal type whose text contains an escaped carriage return, such as a prefix followed by `\r` before an interpolation. The printer emits a raw carriage return. TypeScript normalizes raw CR to LF in template literals, so the displayed type accepts different strings when copied into source.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cooked carriage returns are emitted without an escape
- confidence: sure

## Markdown punctuation in a TypeDoc link can break the generated link
- where: packages/forge/src/vite/typedoc/print.ts:142 (inlineTag)
- scenario: Write an external link to an API page whose URL contains an unmatched closing parenthesis, such as `https://example.com/api/close)`. The generated Markdown puts that URL directly inside parentheses, so the first closing parenthesis ends the destination and the link drops part of the URL. Plain labels containing an unmatched bracket can similarly break the link label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generated Markdown links interpolate unescaped fields
- confidence: sure

## A throwing probe stopper can strand the probe and its temporary directory
- where: packages/forge/src/vite/watchProbe.ts:58 (fileEventsArrive)
- scenario: Pass a custom `WatchDir` whose stopper throws on cleanup and let it report asynchronously or time out. `settle` marks the probe settled and clears both timers, then the stopper throws before directory removal and before resolving or rejecting the promise. The exception escapes the callback and the probe cannot settle on any later event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded cleanup runs before promise settlement
- confidence: sure

## Probe warnings use the fallback's sweep settings when an explicit recovery plugin wins
- where: packages/forge/src/vite/watchProbe.ts:126 (warnWhenWatchIsSilent)
- scenario: Configure Forge before an explicit `watchRecovery({ quietMs: Infinity })` and have the probe return false. The active copy is the explicit one, which only checks requests, but the warning finds Forge's earlier fallback and says edits will also be pushed once the watcher is quiet.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: warning and recovery choose the active plugin by different rules
- confidence: sure

## A request can replay a save before the healthy watcher reports it
- where: packages/forge/src/vite/watchRecovery.ts:208 (weaselWatchRecovery)
- scenario: Save a served module and refresh before the watcher delivers its ordinary change event, for example during the 50 ms write-settle window. The request immediately emits a synthetic change and logs a missed event. When the actual event arrives, Vite processes a second change and can send a second update or reload. The sweep path waits for watcher latency to avoid this sequence.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: request-time invalidation is coupled to immediate watcher replay
- confidence: sure

## A stat failure is replayed as a file deletion
- where: packages/forge/src/vite/watchRecovery.ts:80 (servedFiles.missed)
- scenario: Temporarily remove search permission from a directory containing a previously served module. The next request or quiet sweep sees `EACCES` from stat, synthesizes an unlink for the file, and drops its tracking. The file still exists and may become readable again without any event for that path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stat errors are conflated with missing files
- confidence: sure

## A reused recovery plugin retains its closed server and tracked paths
- where: packages/forge/src/vite/watchRecovery.ts:237 (buildEnd)
- scenario: Keep a recovery plugin in a reusable Vite configuration, serve a project, and close the server. The plugin still holds the closed Vite server with its module graphs, all served-file stamps and any unfinished loads. A subsequent server started with watching disabled also leaves these references in place because its configure hook returns early.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown only clears the interval
- confidence: sure

## Wrapper matching misses a helper's nested installation of Forge
- where: packages/forge/src/vite/wrappers.ts:41 (createWrapperResolver)
- scenario: A story imports `meta` and `story` from a shared helper that re-exports them from its own installed Forge version. The story's importer resolves the app's Forge version, so the helper's exports have different declaration keys and never enter the wrapper map. The wrappers have the same native runtime contract, but the index does not recognize them as such and loses native metadata and export filtering.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Forge identity is resolved only from the story importer
- confidence: sure

## Links to TypeDoc re-export aliases lose their reference pages
- where: packages/forge/src/vite/typedoc/json.ts:131 (indexProject)
- scenario: A prop's comment links to a renamed re-export whose TypeDoc link target is the alias reflection ID. The workspace reference builder creates a page for the alias, but Forge skips its reflection entirely, so the prop panel renders the name as plain code with no link.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference reflections are skipped before building the link index
- confidence: sure

## Array types with inferred elements print invalid TypeScript
- where: packages/forge/src/vite/typedoc/print.ts:72 (POSTFIX, used by typeText)
- scenario: Document a method using `T extends (infer U)[] ? U : never`. The array's element is an inferred type. The printer emits `T extends infer U[] ? U : never`. TypeScript's infer parser does not accept a postfix array suffix there. For a constrained infer element it can instead attach the array suffix to the constraint, changing what is inferred.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: postfix operands omit the infer type from the parenthesization rules
- confidence: sure

## Const type parameters lose literal inference in displayed signatures
- where: packages/forge/src/vite/typedoc/print.ts:128 (typeParameterText)
- scenario: Document a ref method typed as `collect<const T extends readonly string[]>(items: T): T`. TypeDoc serializes `flags.isConst`, but the printed signature drops `const`. A caller copying the signature no longer gets the same literal inference from an inline array.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/json.ts
- size: line
- cause: type parameter flags are not rendered
- confidence: sure

## Abstract constructor types print as concrete constructors
- where: packages/forge/src/vite/typedoc/print.ts:117 (signatureParts)
- scenario: An API accepts a parameter typed as `abstract new () => Base`. TypeDoc records an abstract constructor signature, but the Forge panel prints `new () => Base`, incorrectly excluding abstract classes as arguments.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/typedoc/json.ts
- size: line
- cause: constructor rendering ignores the abstract flag
- confidence: sure

## A missed deletion can keep serving the old transform with HMR disabled
- where: packages/forge/src/vite/watchRecovery.ts:148 (recover)
- scenario: Serve a module with `server.hmr: false`, delete its file without a watcher event, then request it again. Recovery discards the file's stamps and replays unlink, but Vite's unlink handler only removes importer relationships and the HMR path is disabled. The cached transform can still answer the request, with no tracking left to recheck it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: synthetic unlink skips synchronous module invalidation
- confidence: sure

## Request-only recovery misses URL aliases for a served module
- where: packages/forge/src/vite/watchRecovery.ts:234 (watchRecovery transform handler)
- scenario: With `quietMs: Infinity`, load a module through an extensionless script URL such as `/entry` that Vite resolves to `entry.ts`. Vite's module graph canonicalizes the URL to `/entry.ts`, so Forge stores that key. After a missed save, a repeated request to `/entry` never checks the file and Vite returns the stale cached transform.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw request lookup uses canonical module URLs as exact keys
- confidence: sure

## Accessor types lose the setter's accepted input type
- where: packages/forge/src/vite/typedoc/print.ts:103 (memberText)
- scenario: Document a callback whose argument has `get size(): number` and `set size(value: number | string)`. The panel prints `{ size: number }`, so the displayed type rejects a string assignment that the actual setter accepts. TypeDoc supplies both signatures.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: read and write accessors are collapsed to one property type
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

<!-- done: 16 findings, files read: 8 -->
