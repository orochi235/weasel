## Package-relative TypeDoc paths can attach another package's documentation
- where: packages/forge/src/vite/typedoc/json.ts:122 (indexProject)
- scenario: A TypeDoc project contains a package module named @a/ui with no packageVersion and documents Button at src/Button.tsx. Forge reads @b/kit's own src/Button.tsx while @b/kit is absent from the JSON. With just one suffix match, the lookup accepts @a/ui's props and reference link because the index recorded no package for that export.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: package ownership inferred from optional version metadata
- confidence: sure

## Links to members of inline type-operator operands lose their destination
- where: packages/forge/src/vite/typedoc/json.ts:152 (reflectionsUnder)
- scenario: A TypeDoc comment links by reflection ID to a property in the inline object operand of a keyof type alias. Its declaration sits inside the operator's target object. The traversal discards the entire operand, so the link degrades to plain code even if href has a page for the containing alias.
- evidence: read
- severity: low
- fix:
- size: function
- cause: type operands and references share the target key
- confidence: sure

## Type printing changes the write type of an accessor
- where: packages/forge/src/vite/typedoc/print.ts:103 (memberText)
- scenario: A displayed overload accepts an inline object with get value(): number and set value(input: number | string). Forge prints value: number, claiming the object accepts only numbers when assigned to. Getter and setter syntax can preserve their distinct types.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessor pair collapsed to its getter's type
- confidence: sure

## TypeDoc links with a closing parenthesis can navigate to a truncated URL
- where: packages/forge/src/vite/typedoc/print.ts:148 (inlineTag)
- scenario: A JSDoc link targets https://example.com/files/report).pdf, where the closing parenthesis is part of the filename. Forge emits it verbatim in a Markdown link. InlineScan treats that parenthesis as the delimiter and links to https://example.com/files/report, with the rest rendered as text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URL inserted without encoding Markdown delimiters
- confidence: sure

## The silent-watcher warning can promise sweeps that are disabled
- where: packages/forge/src/vite/watchProbe.ts:126 (warnWhenWatchIsSilent)
- scenario: Enable forge, add watchRecovery({ quietMs: Infinity }) to the Vite config, and start with a silent OS watcher. The explicit recovery plugin wins, but the probe reads the earlier forge fallback's api.sweeps and promises that edits will be pushed within seconds while idle. The active plugin checks only on requests.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/watchRecovery.ts
- size: function
- cause: probe and recovery select different plugin copies
- confidence: sure

## A throwing probe stopper can leave the check pending
- where: packages/forge/src/vite/watchProbe.ts:58 (fileEventsArrive)
- scenario: A custom WatchDir calls back asynchronously and its returned stopper throws during cleanup. The event callback throws, the temporary directory remains, and the probe promise never settles because settled was already set. A failing stopper should still let the probe clean up and settle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded callback before cleanup and settlement
- confidence: sure

## A recovery plugin instance can only track one running Vite server
- where: packages/forge/src/vite/watchRecovery.ts:183 (watchRecovery.configureServer)
- scenario: Start two Vite servers from inline configs sharing one watchRecovery() instance. Configuring the second clears the first server's timer and stamps. The first server's existing middleware and watcher callbacks now use the shared state, so they can miss edits or replay them through the second server.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: server-specific state stored on the plugin instance
- confidence: sure

## Closing a server retains its recovery state
- where: packages/forge/src/vite/watchRecovery.ts:237 (watchRecovery.buildEnd)
- scenario: A host retains its Vite config for reuse after closing the server. Recovery clears the interval but retains the closed server, all served-file and URL entries, and pending reads through the plugin hooks. Restart clears some of these only on the next configureServer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown stops the interval without releasing captured server state
- confidence: sure

## A failed stat can send a synthetic deletion for an existing module
- where: packages/forge/src/vite/watchRecovery.ts:81 (servedFiles.missed)
- scenario: A served source file lives on a mounted development filesystem that temporarily returns EIO for stat. The request check treats the error as a deletion, drops the stamp, and emits unlink. Forge's watcher can remove the corresponding story from the index even though its file still exists, and the next successful stat cannot recover the discarded registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all stat errors treated as file absence
- confidence: sure

## macOS polling skips write settling even without the FSEvents backend
- where: packages/forge/src/vite/watchSettle.ts:15 (settledWatch)
- scenario: A macOS developer works around stalled FSEvents with server.watch.usePolling and a short polling interval. Two separately observed writes less than 50 ms apart can still fall into Chokidar's change throttle, but settledWatch skips the option that waits for the final write based solely on the platform.
- evidence: read
- severity: low
- fix:
- size: line
- cause: platform check substitutes for watcher backend check
- confidence: likely

## A helper's separate installation of forge defeats wrapper recognition
- where: packages/forge/src/vite/wrappers.ts:41 (createWrapperResolver)
- scenario: A workshop uses forge 1.x and imports defineMeta from a helper package that re-exports meta from its own nested forge installation. The resolver builds the recognized bindings from the workshop's copy and compares their physical declaration paths to the helper's copy. It treats the actual forge meta call as an ordinary call, so the static index can lose its declared title and list non-story exports.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/trace.ts
- size: design
- cause: wrapper identity tied to the importing story's installation
- confidence: sure

## Type printing emits invalid object types for string-keyed members
- where: packages/forge/src/vite/typedoc/print.ts:106 (memberText)
- scenario: TypeDoc supplies a member named aria-label for an inline object type with a quoted 'aria-label' property. A displayed overload prints { aria-label: string }, which is invalid TypeScript. The same raw-name interpolation also applies to method and accessor branches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reflection names inserted as source without property-name quoting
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

<!-- done: 12 findings, files read: 8 -->
