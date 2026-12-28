## Namespace links in Forge point to missing reference pages
- where: packages/forge/src/vite/typedoc/json.ts:144 (indexProject)
- scenario: A component prop's TypeDoc comment links by reflection ID to an exported namespace such as ui's motifs. Forge records the namespace as a symbol and apps/forge's href callback makes a symbol route for motifs. The reference builder's listedIn expands namespaces into their members and emits no symbol for the namespace itself, so the generated link has no destination. A link to the namespace should use an existing reference destination or render as text.
- evidence: read
- severity: low
- fix: apps/forge/vite.config.ts, scripts/lib/reference/project.ts
- size: design
- cause: namespace indexing assumes a symbol page exists
- confidence: sure

## Polling or write settling configured beyond half a second produces duplicate change events
- where: packages/forge/src/vite/watchRecovery.ts:159 (check)
- scenario: Set `server.watch.awaitWriteFinish: true` to use Chokidar's two-second stability threshold, then save a served module and refresh after one second. Recovery emits a synthetic change based on the file's age. Chokidar subsequently emits the real change once the write has settled. Both reach Vite and trigger update processing, although watchRecovery promises to leave reported changes to the watcher once. The default sweep can also replay changes ahead of a deliberately slow polling interval.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: fixed latency budget independent of watcher settings
- confidence: sure

## A raw stylesheet import can erase the normal stylesheet's watched dependencies
- where: packages/forge/src/vite/watchRecovery.ts:47 (pulledInBy)
- scenario: Serve a stylesheet that imports a partial and also serve its `?raw` variant. Edit the parent so the normal CSS transform fails, then fetch `?raw`, which can still serve the source as text without processing imports. The next quiet sweep skips the invalidated normal variant and counts the finished raw variant as an empty dependency set. This drops the previously tracked partial, so fixing the partial while events are silent cannot trigger recovery. Dependency tracking should retain each variant's last known imports until that variant completes.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: incomplete graph snapshot replaces file-wide dependency set
- confidence: likely

## The first failed edit to a stylesheet can make its CSS partials unrecoverable
- where: packages/forge/src/vite/watchRecovery.ts:253 (watchRecovery transform hook)
- scenario: On a fresh server, request a stylesheet whose imported partial has a CSS syntax error. Vite's CSS transform throws before it records its dependency graph, and recovery's pre-transform hook has only stamped the parent stylesheet. Fix just the partial while OS events are silent. The quiet sweep has no entry to check for the partial, even though this is the edit that can clear the error overlay. Recovery needs to retain the dependency paths read by failed stylesheet transforms as well.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/watchServed.ts
- size: design
- cause: dependency discovery requires a successful transform
- confidence: likely

## Probe timeouts can leave a top-level await unsettled and the probe directory behind
- where: packages/forge/src/vite/watchProbe.ts:105 (fileEventsArrive)
- scenario: A standalone ESM diagnostic awaits fileEventsArrive as its only asynchronous operation, before starting a dev server. The filesystem watcher, rewrite timer, and deadline are all unrefed, so Node can exit with an unsettled top-level await before it receives the event or returns false after the documented wait. The cleanup in settle never runs. A caller awaiting the probe should receive its result and have the probe directory removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: every handle that could settle the probe is unrefed
- confidence: sure

## Explicit code links lose their code formatting when the label contains a backtick
- where: packages/forge/src/vite/typedoc/print.ts:196 (inlineTag)
- scenario: Write a prop doc with an explicit `@linkcode` to a formatting helper and use a template literal as its display label. The literal's backticks send the label through the same inline-markdown path as `@linkplain`, so the backticks are interpreted as markup or the label renders as ordinary text. The explicit code tag should render the full literal label as code, including its backticks.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: design
- cause: backtick heuristic overrides explicit linkcode tag
- confidence: sure

## A source alias can hide genuine story wrappers reached through a built entry
- where: packages/forge/src/vite/wrappers.ts:96 (forgeKinds)
- scenario: In a Vite setup that aliases `@weasel-js/forge` to its source entry, import meta as usual and use a linked helper that re-exports story from the same package's built entry by file path. The runtime accepts the built wrapper through the shared brand. Forge's fallback recognizes the built declaration as belonging to the forge package, but resolves the bare specifier again under the same global alias and compares against the source declaration a second time. The built callee is never identified as forge's story, so an otherwise valid story can be omitted from the index.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback reuses aliased resolution instead of checking the reached installation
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
