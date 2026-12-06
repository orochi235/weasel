## A shell config can drop its whole capture allowlist without warning
- where: packages/forge/src/vite/shellTitle.ts:70 (shellAllowOrigins)
- scenario: A config declares `capture: { allowOrigins: ['https://fonts.gstatic.com'].concat(extraOrigins) }`. The browser-side config can evaluate the array, but the server drops it and the font fails to load in captures. The callback receives no source text or warning because the unrecognized list becomes an empty array before the per-entry check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only elements of recognized array literals are diagnosed
- confidence: sure

## A removed shell config leaves its dropped-origin warning suppressed
- where: packages/forge/src/vite/shellTitle.ts:92 (readShellFields)
- scenario: Serve a config with an invalid origin, remove the config and request a page again, then restore it with the same invalid entry. The initial warning is emitted, but the restored problem is silent. The failed read returns before clearing the most recent warning set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: early return skips warning-state update
- confidence: sure

## A slow wrapper resolution can overwrite the result of a newer story edit
- where: packages/forge/src/vite/storyIndex.ts:105 (createStoryIndex, settle)
- scenario: A story imports `meta` from a helper. While settling that version is waiting on Vite, save a new version that imports the same local `meta` from an unrelated helper and let the newer update finish first. The first pass can then install the old wrapper classification and re-index the new source with it. The membership check passes because the same story path is still present.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: asynchronous resolutions have no per-story revision check
- confidence: sure

## A newly added helper can change import resolution without re-indexing its stories
- where: packages/forge/src/vite/storyIndex.ts:117 (createStoryIndex, update)
- scenario: A story imports `meta` through `./helper`, which currently resolves to `helper/index.ts`. Add a higher-priority `helper.ts` exporting a different `meta`. The story stays classified using the old helper because its previously successful resolution neither read the new path nor set `unresolved`.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: add invalidation ignores successful resolutions that a new file can shadow
- confidence: sure

## A colliding story file can later appear in the index without a loaded importer
- where: packages/forge/src/vite/storyIndex.ts:132 (createStoryIndex, update)
- scenario: With the workshop open, add a file that duplicates the only story ID of an existing file and loses the duplicate tie. The deduplicated index is unchanged, so the plugin skips reloading importers even though the raw set of importable files grew. Give the added file a unique story ID in the next edit. The plugin pushes the new index but again skips reloading importers because both raw snapshots now include the file.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: index equality masks an independent importer-set change
- confidence: sure

## A file discovered in an outside brace alternative can be missed when added later
- where: packages/forge/src/vite/storyGlob.ts:23 (globBase)
- scenario: Configure `{../common,../extra}/**/*.stories.tsx`. Startup scans both directories, but `globBase` returns `.` because the first segment contains brace syntax. The caller therefore subscribes only to the Vite root and existing story files. A new story in either sibling directory is absent until a rescan.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: watcher roots are extracted before expanding glob alternatives
- confidence: likely

## A repeated var declaration without an initializer erases its static value
- where: packages/forge/src/vite/topLevel.ts:24 (bindingsOf)
- scenario: A shell config contains `var title = 'Workshop'; var title; export default { title };`. The second declaration changes nothing at runtime, but its declarator replaces the initializer in the binding map, so the served HTML loses the title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uninitialized var redeclaration overwrites an existing initializer
- confidence: sure

## Function body vars hide outer assignments in default parameter initializers
- where: packages/forge/src/vite/topLevel.ts:68 (scopeNames)
- scenario: In a JS config, `let title = 'Old'; function init(x = (title = 'New')) { var title; } init(); export default { title };` assigns the module variable while evaluating the default argument. The reader applies the body var's scope to the argument initializer, misses that assignment, and serves `Old`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: function parameters and body vars share one traversal scope
- confidence: sure

## Method locals hide outer assignments in computed method names
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: In `let title = 'Old'; const obj = { [(title = 'New')](title) {} }; export default { title };`, the computed key sets the module variable before the method can run. The walker applies the method parameter's scope to the key expression, so Forge still reads `Old`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: method scope is applied to the enclosing key expression
- confidence: sure

## Case-local bindings hide outer assignments in the switch discriminant
- where: packages/forge/src/vite/topLevel.ts:104 (assignedNames)
- scenario: In `let title = 'Old'; switch (title = 'New') { default: let title; } export default { title };`, the assignment targets module scope because the switch discriminant is evaluated before entering the case block's lexical environment. Forge sees the case-local declaration while walking the discriminant and serves the old title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case scope is applied to the discriminant
- confidence: sure

## An ambiguous inner barrel can look like a successful export through an outer barrel
- where: packages/forge/src/vite/trace.ts:68 (createTracer, declaring)
- scenario: One barrel star-exports two different `meta` bindings. An outer barrel star-exports that ambiguous barrel and a third module that re-exports Forge's `meta`. JavaScript propagates the ambiguity and rejects a named import of `meta`, but the tracer treats the ambiguous branch as missing and classifies the outer barrel's `meta` as Forge's.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and ambiguous exports share a null result
- confidence: sure

## A qualified project type has no API definition
- where: packages/forge/src/vite/typeDefs.ts:52 (referencedNames)
- scenario: A prop uses the written type `Models.Options`, where `Models` is a namespace import and `Options` is an interface in a project file. The collector retains only `Models`. Resolving the alias yields a module symbol and the interface is never inspected, so the prop's API type definition is missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: qualified type references are reduced to their namespace
- confidence: sure

## A generic callback can pick up an unrelated API type definition
- where: packages/forge/src/vite/typeDefs.ts:55 (referencedNames)
- scenario: A project declares `interface T { enabled: boolean }` and a prop `onValue: <T>(value: T) => T`. Walking the printed signature collects its locally bound `T`, then looking the name up outside that signature attaches the unrelated interface as its definition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: type references are collected without accounting for local type parameters
- confidence: sure

## Spreading a local array of literal origins drops those origins from captures
- where: packages/forge/src/vite/shellTitle.ts:72 (shellAllowOrigins)
- scenario: Define `const fonts = ['https://fonts.gstatic.com'] as const` in the shell config, then write `allowOrigins: [...fonts, 'https://fonts.googleapis.com']`. The reader already supports the constant when used alone, but with a spread it drops every origin in `fonts` and diagnoses the spread as though its URL strings were unwritten. The same config's font requests succeed or fail depending on how its literal lists are assembled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: statically readable array spreads are discarded
- confidence: sure

## A three-way ID collision is reported as a pair
- where: packages/forge/src/vite/titleReport.ts:64 (titleReport)
- scenario: Three story files declare the same story ID. The report finds all three files but says the ID is declared twice and advises renaming one export in the pair. Following the instruction leaves two declarations and the check still fails.
- evidence: read
- severity: low
- fix:
- size: line
- cause: diagnostic assumes two declarations per shared ID
- confidence: sure

## Picking props from the same interface twice loses the second group's TypeDoc comments
- where: packages/forge/src/vite/typedoc/index.ts:153 (collect)
- scenario: A component takes `Pick<Base, 'label'> & Pick<Base, 'value'>`. The first Pick visits Base, then filters out value. The second Pick sees Base marked visited and reads no props, so the live value row misses its TypeDoc enrichment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a recursion guard is shared between independent selections
- confidence: sure

## Indexed-access props can inherit a comment from an unrelated property of the container
- where: packages/forge/src/vite/typedoc/index.ts:137 (collect)
- scenario: A component takes `Settings['panel']` where Settings has a top-level `title` and the selected panel has its own `title` with a different doc comment. TypeDoc collection reads Settings itself. The merge then replaces the live panel title description with the unrelated top-level description.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indexed-access collection ignores the index type
- confidence: sure

## An inline ref handle loses its TypeDoc member documentation
- where: packages/forge/src/vite/typedoc/index.ts:193 (handleOf)
- scenario: Use `forwardRef<{ focus(): void }, Props>(...)`. The live reader lists focus, and TypeDoc represents the inline handle as a reflection with a focus child. The handle reader discards that reflection before member collection, so linked descriptions and TypeDoc overloads never reach focus.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handle discovery accepts references only
- confidence: sure

## Props passed through a generic component base lose their TypeDoc metadata
- where: packages/forge/src/vite/typedoc/index.ts:120 (propsTypeOf)
- scenario: Document `class Base<P> extends React.Component<P>` and `class Widget extends Base<WidgetProps>` in the same TypeDoc project. The traversal follows Base, forgets that Widget supplied WidgetProps, and returns the uninstantiated P. Live rows exist, but the TypeDoc merge has no WidgetProps descriptions, deprecations, or defaults to apply.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive base traversal drops type arguments
- confidence: sure

## Overloaded function-valued ref properties lose their additional signatures
- where: packages/forge/src/vite/typedoc/index.ts:225 (memberDocs)
- scenario: A handle declares `open: { (id: string): void; (index: number): void }`. The live reader treats the callable property as a method and displays its first signature, but TypeDoc places the two call signatures inside the property's reflected type. The merge drops the second overload because signature collection only accepts Method reflections.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callable properties are excluded from TypeDoc signature collection
- confidence: sure

## Ref member deprecation disappears during TypeDoc enrichment
- where: packages/forge/src/vite/typedoc/index.ts:296 (withTypedoc)
- scenario: Mark a documented handle's `reset()` with `@deprecated use clear`. The TypeDoc reader extracts the deprecation, but the merge drops it, leaving the workshop's API page to present reset without its deprecation.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/api.ts, packages/forge/src/frame/index/IndexApi.tsx
- size: design
- cause: member row mapping and display omit deprecation metadata
- confidence: sure

## Files read

packages/forge/src/vite/servePages.ts
packages/forge/src/vite/shellTitle.ts
packages/forge/src/vite/storyGlob.ts
packages/forge/src/vite/storyIndex.ts
packages/forge/src/vite/storybookShims.ts
packages/forge/src/vite/titleReport.ts
packages/forge/src/vite/topLevel.ts
packages/forge/src/vite/trace.ts
packages/forge/src/vite/typeDefs.ts
packages/forge/src/vite/typedoc/index.ts

<!-- done: 21 findings, files read: 10 -->
