## A local import and a re-export with the same spelling share story metadata
- where: packages/forge/src/vite/foreignStories.ts:42 (settled)
- scenario: Import a named story as Primary, export it locally as Original, and independently re-export another named story as Primary. Both declarations set distinct display names. The index classifies each story separately but stores both specs at the same key, so both entries show whichever spec was written last.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: import-local and exported names share a metadata namespace
- confidence: sure

## Local alias chains lose the imported story's display settings
- where: packages/forge/src/vite/indexFile.ts:220 (foreignSpec)
- scenario: Import a story with a name and viewport as Original, then declare const Alias = Original and export const Example = Alias. Story detection follows the bindings to Original, but metadata lookup stops at Alias. The entry falls back to Example and omits the viewport.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts
- size: function
- cause: metadata lookup follows one identifier while classification follows the binding chain
- confidence: sure

## Adding a local annotation hides all imported story metadata
- where: packages/forge/src/vite/indexFile.ts:192 (indexProgram)
- scenario: Import a story that declares an isolate reason, re-export it, and add a local property assignment such as Example.render = renderPreview to the imported object. The synthetic spec contains only the assignment, disables the foreign spec, and loses the isolate reason. The workshop no longer gives the story a separate document.
- evidence: read
- severity: medium
- size: function
- cause: local annotations replace the borrowed spec wholesale
- confidence: sure

## Bracket access to a documented component loses its API table
- where: packages/forge/src/vite/componentOf.ts:113 (assigned)
- scenario: In a CSF meta use component: Controls['Button'] where Controls is an imported namespace. The index reads Controls.Button and the dependency graph can follow it. The API reader recognizes the Babel expression but its TypeScript lookup accepts only identifiers and dot accesses. When the title has no matching named import, the API table is missing.
- evidence: read
- severity: medium
- size: function
- cause: the AST lookup omits element access expressions
- confidence: sure

## Composed namespace re-exports hide dependencies from the graph
- where: packages/forge/src/vite/componentReach.ts:100 (componentsReachedFrom)
- scenario: A toolbar imports a parts barrel as Parts. The barrel exports a controls module as Controls, and the toolbar renders <Parts.Controls.Button />. The walk records Parts.Controls, cannot resolve that namespace as a component binding, and its whole-barrel fallback ignores namespace re-exports for the same reason. The documented Button is missing from the toolbar's dependencies.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/bindings.ts
- size: design
- cause: the dependency walk reduces member chains to their first segment
- confidence: sure

## A new dependency module request can leave open workshops on the old graph
- where: packages/forge/src/vite/depsFeed.ts:103 (module)
- scenario: Tab A has graph A. An edit starts a rebuild for graph B. While it is in flight, a fresh module request builds and serves B to tab B. The module request advances the shared sent marker without broadcasting, so the rebuild drops its update and tab A keeps graph A.
- evidence: read
- severity: medium
- size: design
- cause: the last graph served to one requester doubles as the broadcast baseline
- confidence: sure

## A side-branch deletion erases history for a file kept by a merge
- where: packages/forge/src/vite/history.ts:93 (fileDates)
- scenario: A file was added before a branch split. A feature branch deletes it, and a merge keeps the first parent's copy. Dense-combined output omits that path from the merge because it matches one parent. Reading the feature branch's deletion drops the tracked name before the walk reaches the shared addition, so the file has no history despite still being committed.
- evidence: read
- severity: medium
- size: design
- cause: a flat log applies deletions across sibling ancestry
- confidence: sure

## Exporting an existing destructured binding bypasses story spec extraction
- where: packages/forge/src/vite/indexFile.ts:161 (indexProgram)
- scenario: In CSF, write const { Basic } = { Basic: { name: 'First step', render: renderBasic } }; export { Basic }. The loader names the story First step, while the index calls it Basic. Changing the statement to export const { Basic } makes the index read the name correctly.
- evidence: read
- severity: medium
- size: function
- cause: named export specifiers bypass declarator-level property extraction
- confidence: sure

## A local alias for forge's meta switches a native file to CSF indexing
- where: packages/forge/src/vite/indexFile.ts:182 (indexProgram)
- scenario: Import meta, assign const define = meta, and default-export define({ title: 'UI/Button' }) alongside a real story and an exported object of sample data. Runtime sees branded native meta and skips the data. The index sees the callee define as unknown, substitutes the automatic title, and lists the data as a story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts
- size: function
- cause: value bindings are followed but aliases of the callee are ignored
- confidence: sure

## Namespace imports bypass foreign export classification
- where: packages/forge/src/vite/foreignStories.ts:127 (asking)
- scenario: A native story module imports its fixture module as Fixtures and exports const Rows = Fixtures.makeRows(). The helper returns an array. Exporting the same call through a named import is correctly excluded. With the namespace import, no foreign call is asked about and the index lists Rows, which the runtime discards.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: design
- cause: foreign call questions only represent bare imported identifiers
- confidence: sure

## The graph misses documented components reached through compound members
- where: packages/forge/src/vite/componentReach.ts:100 (componentsReachedFrom)
- scenario: Export Tabs as Object.assign(TabsRoot, { Panel: TabsPanel }), document TabsPanel with component: Tabs.Panel, and render <Tabs.Panel /> in another listed component that imports Tabs by name. The documented Panel resolves to TabsPanel, but the edge walk follows the base import alone, so Panel is missing from the dependency list.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: recorded member accesses are used only for namespace imports
- confidence: sure

## CSF files index ambient variable declarations as stories
- where: packages/forge/src/vite/indexFile.ts:150 (indexProgram)
- scenario: A TypeScript CSF module exports a regular story and uses export declare const FixtureVersion: string to describe an ambient export. The variable has no emitted binding. The index reads the declarator as an unknown runtime value, so the workshop or forgeTest gets an entry the runtime cannot load.
- evidence: read
- severity: low
- size: line
- cause: the named export scan does not check the declaration's ambient flag
- confidence: likely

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

<!-- done: 12 findings, files read: 19 -->
