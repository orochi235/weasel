## Array brackets bind to an infer constraint instead of the inferred element
- where: packages/forge/src/vite/typedoc/print.ts:21 (typeText)
- scenario: A prop type containing `T extends (infer U extends string)[] ? U : never` prints `T extends infer U extends string[] ? U : never`. Copying the displayed type infers the whole array and constrains it to `string[]`, so for `string[]` it yields `string[]` where the original yields `string`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: constrained infer omitted from postfix grouping
- confidence: sure

## Object type members with punctuation print as invalid TypeScript
- where: packages/forge/src/vite/typedoc/print.ts:98 (memberText)
- scenario: A reflected inline type with a property named `data-id` prints `{ data-id: string }` because the TypeDoc member name is interpolated verbatim. The name needs quotes in the displayed type. A quoted method name with punctuation has the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw reflection names emitted as property syntax
- confidence: sure

## Accessor types lose the setter's accepted type
- where: packages/forge/src/vite/typedoc/print.ts:103 (memberText)
- scenario: An inline object type declares `get value(): number` and `set value(input: string | number)`. With both signatures present the printer shows `{ value: number }`, hiding the supported string assignment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: getter type used for both access directions
- confidence: sure

## TypeDoc links with unbalanced parentheses in their URLs break in Markdown
- where: packages/forge/src/vite/typedoc/print.ts:148 (inlineTag)
- scenario: A TypeDoc URL target of `https://example.com/guide)` becomes `[\`the guide\`](https://example.com/guide))`. Markdown closes the link at the first closing parenthesis, dropping the final parenthesis from the destination and displaying it as stray text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unescaped Markdown link destination
- confidence: sure

## A throwing probe cleanup can leave its promise pending
- where: packages/forge/src/vite/watchProbe.ts:58 (fileEventsArrive)
- scenario: A custom watcher returns a stopper that throws and then asynchronously reports an event. The callback sets `settled` and clears both timers, then the stopper throws before the temp directory is removed or the promise resolves. The exception escapes the callback and there is no subsequent opportunity to settle the promise.
- evidence: read
- severity: low
- fix:
- size: function
- cause: user-provided cleanup runs before settlement without protection
- confidence: sure

## The probe can describe the sweep mode of an inactive recovery plugin
- where: packages/forge/src/vite/watchProbe.ts:126 (warnWhenWatchIsSilent)
- scenario: A config places `forge(...)` before an explicit `watchRecovery({ quietMs: Infinity })`. Recovery selects the explicit copy over Forge's fallback, but the probe finds the earlier fallback and tells the user that edits are pushed within seconds. The selected plugin checks files only on request.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: warning and runtime use different plugin selection rules
- confidence: sure

## Request-time recovery replays events while the watcher is still within its grace period
- where: packages/forge/src/vite/watchRecovery.ts:207 (weaselWatchRecovery)
- scenario: Save a served module and reload the page immediately, before chokidar's normal write-settle delay has elapsed. The middleware immediately emits a synthetic change. Chokidar's real change then runs the same listeners again. The documented half-second grace period only applies to sweeps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request path bypasses event grace and duplicate suppression
- confidence: sure

## Sweep recovery can wait an entire extra quiet interval after detecting an edit
- where: packages/forge/src/vite/watchRecovery.ts:212 (watchRecovery)
- scenario: Configure a 30-second quiet interval and miss a write to a served file. The first quiet check records the changed timestamp, but the next check is 30 seconds later, so the page remains stale for another 30 seconds after detection despite the documented half-second replay delay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grace expiry is checked only at the sweep cadence
- confidence: sure

## Unreported SSR edits stay cached in a server using watch recovery
- where: packages/forge/src/vite/watchRecovery.ts:219 (watchRecovery.load)
- scenario: An SSR page renders data imported only by its server entry. With OS events unavailable, editing the data module leaves the next SSR render stale, even with sweeps enabled. The SSR module is never recorded by either hook, so the all-environment invalidation in recovery is never reached for it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: served-file tracking is restricted to the client environment
- confidence: sure

## A closed recovery server remains held by its plugin
- where: packages/forge/src/vite/watchRecovery.ts:237 (watchRecovery.buildEnd)
- scenario: Retain a Vite config or its plugin array after closing a dev server. The recovery plugin's hooks still reference the closed server, pending reads, and every served-file stamp because teardown only clears the interval. The plugin pins the old server and these maps for as long as the config is retained.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown clears the timer but retains server state
- confidence: sure

## The macOS settle exemption also applies when the server uses polling
- where: packages/forge/src/vite/watchSettle.ts:15 (settledWatch)
- scenario: On macOS, configure Forge with `server.watch: { usePolling: true, interval: 10 }` to work around a silent native watcher. Two writes picked up by polls less than 50 ms apart can still hit the change throttle this helper is intended to avoid, because the platform check suppresses write settling even though the server is no longer using FSEvents.
- evidence: read
- severity: low
- fix:
- size: line
- cause: native watcher behavior inferred from platform alone
- confidence: likely

## A TypeDoc link to a documented namespace loses its destination
- where: packages/forge/src/vite/typedoc/json.ts:127 (indexProject)
- scenario: A component prop comment links to an exported namespace such as `Widgets`. When TypeDoc supplies the namespace's reflection ID and the caller's href resolver could supply its page, the comment still renders as plain code. The namespace is traversed as a container but never given an `exportOf` entry, so the href resolver never sees it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: namespace traversed without indexing its own reflection ID
- confidence: sure

## Wrapper resolution classifies imports from disk even when Forge tests transformed source
- where: packages/forge/src/vite/wrappers.ts:54 (createWrapperResolver)
- scenario: A Vite pre-transform adds `export { helper } from './helpers'` to a story file using Forge metadata. If the helper is a utility rather than a story, the resolver should exclude it from the story index. Forge's test transform supplies the generated source for indexing, but foreign classification reparses the on-disk file, never asks about the added re-export, and leaves it eligible for indexing as a story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexStory.ts
- size: function
- cause: foreign classification reads a different version of the entry module
- confidence: likely

## Files read

packages/forge/src/vite/typedoc/json.ts
packages/forge/src/vite/typedoc/print.ts
packages/forge/src/vite/virtualModules.ts
packages/forge/src/vite/warnNew.ts
packages/forge/src/vite/watchProbe.ts
packages/forge/src/vite/watchRecovery.ts
packages/forge/src/vite/watchSettle.ts
packages/forge/src/vite/wrappers.ts

<!-- done: 13 findings, files read: 8 -->
