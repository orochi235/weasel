## A second local alias loses an imported story's metadata
- where: packages/forge/src/vite/indexFile.ts:220 (foreignSpec)
- scenario: In a native story file import a story with a custom name and isolate reason as Shared, then declare const First = Shared and export const Primary = First. The classifier follows both aliases, but the metadata lookup asks for First, while the foreign reader records the spec under Shared. The index uses the generated name and drops the isolate reason.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts
- size: function
- cause: metadata lookup stops before the imported binding
- confidence: sure

## Imports and re-exports with the same spelling share story metadata
- where: packages/forge/src/vite/foreignStories.ts:40 (settled)
- scenario: Import a named story as Primary and expose it as Secondary, then re-export a different module's story as Primary. Both stories index, but their distinct names, viewports and isolate reasons are stored in the same specs slot and both entries use the surviving spec.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: import locals and exported names share a metadata keyspace
- confidence: sure

## Component reach stops at a namespace re-export
- where: packages/forge/src/vite/componentReach.ts:97 (walkFile)
- scenario: A listed component renders <Parts.Widgets.Button />, where Parts is a namespace import from a local barrel that has export * as Widgets from './widgets', and Button is listed too. The reference collector records Parts.Widgets and the reach walk follows only Widgets. Resolving that namespace as a binding returns null, and walking the barrel whole still cannot follow its namespace re-export to the Button binding. The expected edge is missing.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/bindings.ts
- size: design
- cause: the reach walker resolves only one member of a namespace path
- confidence: sure

## A component with a comma in its story title cannot look up issues
- where: packages/forge/src/vite/issues/endpoint.ts:169 (serveIssues)
- scenario: A story with title Examples/Copy, Cut and Paste has a valid title and the Issues panel requests its component name. The endpoint returns 400 before contacting GitHub, even when the repository already has the corresponding label. The filing link uses the same title without the lookup restriction.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/tracker.ts
- size: design
- cause: issue filing and lookup disagree about supported label names
- confidence: sure

## The CSF index lists Forge's reserved metadata exports as stories
- where: packages/forge/src/vite/indexFile.ts:184 (indexProgram)
- scenario: A CSF file exports an object as __forgeApi or __forgeArgTypes alongside its stories. The object passes the index's value filter and produces a sidebar row and a forgeTest case. The CSF loader explicitly skips both names, so loading the indexed entry fails.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: index and loader use different reserved export filters
- confidence: sure

## An annotation on the original CSF binding is lost through a const alias
- where: packages/forge/src/vite/indexFile.ts:190 (indexProgram)
- scenario: Define const Base = () => <Demo />, assign Base.storyName = 'Compact', then export const Primary = Base. The loader names Primary Compact because both bindings hold the same function. The index looks for assignments only under Primary and generates the name Primary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: assignments are indexed by spelling instead of the aliased object
- confidence: sure

## Calling a local alias of meta switches the index to CSF rules
- where: packages/forge/src/vite/indexFile.ts:182 (indexProgram)
- scenario: Import meta and story from forge, declare const define = meta, and export default define({ title: 'Controls/Button' }). The default value is branded as native at runtime. The index checks for a wrapper named define, misses the explicit title, and lists non-story object exports under CSF rules.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts, packages/forge/src/vite/nativeExports.ts
- size: function
- cause: wrapper detection resolves the exported result but stops at a callee alias
- confidence: sure

## Metadata disappears when a followed factory creates the story
- where: packages/forge/src/vite/foreignStories.ts:90 (declared)
- scenario: Export a helper's const Shared = makeStory(), where makeStory returns story({ isolate: 'needs its own document', render: ... }), and re-export Shared from a native story file. The reader classifies Shared as a story but extracts metadata only from the outer call or an identifier. The workshop and forgeTest use an index entry with no isolate reason.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: design
- cause: factory return analysis retains classification without the spec
- confidence: sure

## Quoted component member access loses the component's API
- where: packages/forge/src/vite/componentOf.ts:125 (nodeAt)
- scenario: A CSF meta uses component: Widgets['Button'] with Widgets imported as a namespace. The index records Widgets.Button and the dependency graph finds Button. The API reader drops the element access because nodeAt only accepts identifiers and dot accesses, then finds no standalone Button import as a fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: narrower member syntax in the TypeScript source lookup
- confidence: sure

## A side branch's deletion erases history of a file kept by the merge
- where: packages/forge/src/vite/history.ts:93 (fileDates)
- scenario: Add Button.tsx on main, delete it on a side branch, and merge while retaining main's Button.tsx unchanged. Dense-combined omits the path from the merge because it equals one parent, then the log still includes the side branch's D record. The parser stops following Button.tsx before reaching its original addition, so the component loses its history.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a single path state is shared across both parents
- confidence: sure

## A package rename during a history read can cache the previous package's versions
- where: packages/forge/src/vite/history.ts:226 (createHistoryReader)
- scenario: Edit package.json to rename a package while a history read awaits git name-rev for the old name. The versions come from the old tag set, but the completed cache entry reads the new package name from disk for its key. A subsequent read with unchanged HEAD, tags and sources keeps returning the old versions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: package names for the cache key and the queries are sampled at different times
- confidence: sure

## A destructured namespace component is absent from the dependency graph
- where: packages/forge/src/vite/componentReach.ts:100 (walkFile)
- scenario: A listed component imports * as Parts from a file declaring a listed Button and uses const { Button } = Parts before rendering it. The reader records Parts without a member, so the graph follows the namespace as a whole. It refuses to enter the Button file because it declares a listed component and never records the Button edge.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts
- size: function
- cause: destructuring yields no static member reference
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

<!-- done: 12 findings, files read: 19 -->
