## A local alias chain drops the metadata of an imported story
- where: packages/forge/src/vite/indexFile.ts:220 (foreignSpec)
- scenario: A native story file imports a story named `Shared` with an explicit name and viewport, then declares `const Alias = Shared; export const Example = Alias`. The classifier follows the chain to `Shared`, but the metadata lookup asks for `Alias`, so the index falls back to the export name and omits the viewport while the loaded story retains both.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts
- size: function
- cause: spec lookup stops before the imported binding
- confidence: sure

## Import and re-export metadata can overwrite each other
- where: packages/forge/src/vite/foreignStories.ts:42 (settled)
- scenario: A native file imports `Shared` from one module, exports it as `First`, then re-exports `Shared` from another module that sets a different display name or viewport. Both classification answers can coexist, but their specs are stored under the same `Shared` key, so at least one index entry gets the other story's metadata.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: local and exported names share a spec namespace
- confidence: sure

## A re-exported destructured story loses its metadata
- where: packages/forge/src/vite/foreignStories.ts:84 (declared)
- scenario: A helper exports `const { Demo } = { Demo: story({ name: 'Custom demo', render: () => null }) }` and a native story file re-exports `Demo`. Following the declaration reads the raw top-level binding rather than the property value that `indexProgram` reads for the same declaration, so the story's explicit name disappears from the index.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts
- size: function
- cause: different readers for destructured exports
- confidence: likely

## Serving a fresh dependency graph can leave existing workshop tabs stale
- where: packages/forge/src/vite/depsFeed.ts:103 (module)
- scenario: Tab A holds a graph, an edit starts a rebuild, and a second graph request builds and returns the changed graph before the rebuild finishes. The request updates the shared `depsSent` and `sentBuild` without notifying Tab A, then the original rebuild is discarded. Even a later rebuild with identical data suppresses the push to Tab A.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: design
- cause: HTTP responses and broadcasts share one delivery watermark
- confidence: sure

## A namespace destructure hides component dependencies when the namespace also has a direct member read
- where: packages/forge/src/vite/componentReach.ts:100 (walkFile)
- scenario: A component imports a local namespace as `Parts`, destructures `const { Button } = Parts` inside its render, and renders both `<Button />` and `<Parts.Icon />`. The walk sees the explicit `Parts.Icon` use and visits only that member, so the component graph omits Button.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: explicit member reads suppress other uses of the same namespace
- confidence: sure

## String-key component access resolves in the story graph but loses its API
- where: packages/forge/src/vite/componentOf.ts:121 (nodeAt)
- scenario: A story declares `component: Parts['Button']` with a namespace import from a project module. The static index and binding graph interpret the literal member, but the TypeScript source lookup accepts only identifiers and dot accesses. With a title whose last segment is not an imported component, the TypeScript component lookup returns null and the component API is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Babel and TypeScript readers accept different member expressions
- confidence: sure

## A merge can replace a file's original creation date
- where: packages/forge/src/vite/history.ts:88 (fileDates)
- scenario: A feature branch adds a component, main never had that path, and the integrator edits the component before completing a non-fast-forward merge. The merge has an `AM` record for that path, added relative to main and modified relative to the feature branch. Treating its first letter as a standalone add stops tracing at the merge and loses the original creation commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: combined status reduced to the first parent
- confidence: likely

## Git ref polling misses commits and tags stored in a reftable
- where: packages/forge/src/vite/gitRefs.ts:27 (refsStampOf)
- scenario: Run the workshop from a Git repository initialized with `--ref-format=reftable`. A commit on the current branch or a new tag changes the reftable, with the HEAD symref and loose-ref stamps unchanged. The poll and watcher never report the move, so connected pages retain old component history until another change rebuilds it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ref changes observed through files-backend paths only
- confidence: sure

## Literal isolation on a factory-returned story does not reach the index
- where: packages/forge/src/vite/indexFile.ts:190 (indexProgram)
- scenario: A native story file defines `const makeDemo = () => story({ isolate: 'needs its own document', render: () => null }); export const Demo = makeDemo()`. The classifier recognizes the documented factory pattern, but the spec reader only unwraps direct wrapper calls, so the workshop embeds the story and forgeTest registers it to run on the shared page.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts
- size: design
- cause: classification follows function returns but metadata extraction does not
- confidence: sure

## A property assignment erases unrelated metadata from an imported story
- where: packages/forge/src/vite/indexFile.ts:192 (indexProgram)
- scenario: A native file imports a story with a name and isolate reason, sets its viewport with `Shared.viewport = { width: 800, height: 600 }`, and exports it. The runtime story retains all three properties, but the index treats the assignment-only spec as complete, so it drops the name and isolate reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local annotations replace the borrowed spec wholesale
- confidence: sure

## Aliasing the native meta function makes the index treat native exports as CSF
- where: packages/forge/src/vite/indexFile.ts:182 (indexProgram)
- scenario: A file imports forge's `meta`, declares `const makeMeta = meta`, and default-exports `makeMeta({ title: 'Buttons' })`. It also exports a plain fixture object and a real story. The runtime brands the meta and skips the fixture, but the index cannot associate the local callee with the imported wrapper, so it uses the automatic title and lists the fixture as a story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts
- size: function
- cause: wrapper lookup uses the callee spelling instead of its binding
- confidence: sure

## Aliasing an imported factory bypasses foreign story classification
- where: packages/forge/src/vite/indexFile.ts:188 (indexProgram)
- scenario: A native file imports `makeRows`, which returns a plain array, declares `const rowsForDemo = makeRows`, and exports `const rows = rowsForDemo()`. A direct call to `makeRows()` is classified and excluded. For the local alias, the classifier arrives at the imported identifier via its local-call path and never asks the foreign resolver, so the index registers a story the runtime skips.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: function
- cause: imported calls are only classified when written directly
- confidence: sure

## Named imports of re-exported namespaces lose component dependency edges
- where: packages/forge/src/vite/componentReach.ts:100 (walkFile)
- scenario: A barrel uses `export * as Parts from './parts'`, then a component imports `{ Parts }` from the barrel and renders `<Parts.Button />`. The walk only examines member reads for syntactic namespace imports. Binding resolution cannot produce a component key for the namespace itself, so Button is omitted, including when the barrel lives outside the component's helper directory.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: member tracking checks import syntax instead of the resolved namespace
- confidence: sure

## An ordinary comma in a component title prevents its issues from loading
- where: packages/forge/src/vite/issues/endpoint.ts:169 (serveIssues)
- scenario: A story author titles a component `Controls/Copy, Cut and Paste`. The issue filing link generates the label from that title, but listing for the same component rejects the request before looking up the label. The panel cannot show an existing issue carrying the generated label.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/issues/answer.ts, packages/forge/src/shell/issues/tracker.ts
- size: function
- cause: filing and listing accept different component titles
- confidence: sure

## Files read

packages/forge/src/vite/componentOf.ts
packages/forge/src/vite/componentProps.ts
packages/forge/src/vite/componentReach.ts
packages/forge/src/vite/depsFeed.ts
packages/forge/src/vite/entries.ts
packages/forge/src/vite/folderTitles.ts
packages/forge/src/vite/foreignStories.ts
packages/forge/src/vite/forgeTest.ts
packages/forge/src/vite/freeNames.ts
packages/forge/src/vite/gitRefs.ts
packages/forge/src/vite/history.ts
packages/forge/src/vite/html.ts
packages/forge/src/vite/index.ts
packages/forge/src/vite/indexFile.ts
packages/forge/src/vite/indexStory.ts
packages/forge/src/vite/isolateReport.ts
packages/forge/src/vite/issues/answer.ts
packages/forge/src/vite/issues/endpoint.ts
packages/forge/src/vite/jsonModule.ts
<!-- done: 14 findings, files read: 19 -->
