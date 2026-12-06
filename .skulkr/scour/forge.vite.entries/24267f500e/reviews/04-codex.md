## Controls lose values from a prop present on several union branches
- where: packages/forge/src/vite/componentProps.ts:16 (propsOf)
- scenario: A component accepts `{ kind: 'a'; size: 'small' } | { kind: 'b'; size: 'large' } | { kind: 'c' }` → the returned symbol for `size` exposes only the first branch's value instead of both supported values.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/vite/apiTable.ts
- size: function
- cause: first member symbol wins for nonshared props
- confidence: sure

## Concurrent dependency module requests can leave a page on the pre-edit graph
- where: packages/forge/src/vite/depsFeed.ts:99 (createDepsFeed)
- scenario: Two pages request deps.js while no snapshot is cached and a source edit arrives during both builds → the first request to finish clears the serving flag and consumes the queued edit. The edit rebuild can then push the new graph before the other request finishes and serves its old snapshot, leaving that page stale until another edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: overlapping builds share a boolean serving flag
- confidence: likely


## Using one helper adds components used only by other exports
- where: packages/forge/src/vite/componentReach.ts:71 (componentsReachedFrom)
- scenario: Button calls `formatLabel` from a sibling helpers module that also exports `renderMenu`, which renders Menu → the dependency graph claims Button uses Menu even if its chosen helper never refers to it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traversal starts from every binding in an imported helper module
- confidence: sure

## Browser test injection can redeclare a story file's bindings
- where: packages/forge/src/vite/forgeTest.ts:76 (forgeTest)
- scenario: A generator emits a valid story module with a top-level `__forge_file` variable → the transform appends a second declaration with that name and the test module fails to parse.
- evidence: read
- severity: low
- fix:
- size: function
- cause: injected identifiers are fixed and unchecked
- confidence: sure

## A block-local enum can create a false component dependency
- where: packages/forge/src/vite/freeNames.ts:32 (lexicalNames)
- scenario: A component file imports `Icon` for another export, and a function in that file declares `enum Icon { Small }` locally and reads `Icon.Small` → the dependency scanner attributes that read to the imported component.
- evidence: read
- severity: low
- fix:
- size: line
- cause: local enum declarations are omitted from block scope
- confidence: sure

## History omits edits made during a merge
- where: packages/forge/src/vite/history.ts:122 (createHistoryReader)
- scenario: Two branches edit a component and a merge conflict is resolved by writing a new implementation in the merge commit → the component's last-change date and release come from an earlier branch commit. The log invocation omits merge diffs, so fileDates never sees the resolution.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: git log omits merge diffs by default
- confidence: sure

## Distinct source lists can reuse the same cached Git history
- where: packages/forge/src/vite/history.ts:162 (createHistoryReader)
- scenario: On the same HEAD, read history for the two paths `A.tsx` and `B.tsx`, then for one path containing a newline between those strings → the second read returns history for the first pair. Git can track filenames containing newlines and the log parser already supports them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache key uses a separator that can appear in source paths
- confidence: sure

## Component props depend on which callable appears first in a union
- where: packages/forge/src/vite/componentOf.ts:66 (found)
- scenario: A story documents a component selected by a feature flag between two functions that both accept `label`, but only one also accepts `tone` → the API and controls expose whichever function TypeScript puts first in the union, including props the other branch ignores or omitting props the selected branch supports.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/vite/apiTable.ts
- size: design
- cause: first callable union member wins
- confidence: sure

## Built workshops make requests to the dev-only issues route
- where: packages/forge/src/vite/entries.ts:18 (shellEntry)
- scenario: Open a statically hosted Forge build and focus a component → the Issues panel mounts its connected implementation and requests `__forge/issues`, although Forge installs that route only in configureServer. The static workshop should show the disconnected panel.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/virtualModules.ts, packages/forge/src/vite/plugin.ts
- size: function
- cause: generated shell passes issuesBase in both build and serve modes
- confidence: sure

## Story re-exports lose metadata that decides how they run
- where: packages/forge/src/vite/indexFile.ts:165 (indexProgram)
- scenario: A story file re-exports a branded story with `name: 'Full page'` and `isolate: 'needs its own document'` from a helper module → the index keeps the export but substitutes its export-derived name and omits isolation. The browser test plugin then registers a regular test for that isolated story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts, packages/forge/src/vite/nativeExports.ts
- size: design
- cause: foreign resolution carries classification only
- confidence: sure

## Bracket notation loses CSF2 story annotations
- where: packages/forge/src/vite/indexFile.ts:213 (assignedProps)
- scenario: A CSF2 author writes `Primary['storyName'] = 'Quick start'` or `Primary['parameters'] = { forge: { isolate: 'needs a document' } }` → those properties are set on the runtime function but the static index ignores both assignments.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: assignment reader rejects computed keys before checking for string literals
- confidence: sure

## Exported destructuring leaves valid stories out of the index
- where: packages/forge/src/vite/indexFile.ts:130 (indexProgram)
- scenario: A fixture factory produces branded stories and the file declares `export const { Compact, Expanded } = makeVariants()` → both named exports exist at runtime but neither appears in the workshop or browser tests.
- evidence: read
- severity: low
- fix:
- size: function
- cause: export collection only accepts identifier declarators
- confidence: sure

## Issue filing and lookup use different labels for the same title
- where: packages/forge/src/vite/issues/endpoint.ts:166 (serveIssues)
- scenario: A native meta title ends in a space, as can happen when inserting a display title from a config value → the report link files under the component segment as supplied, while the endpoint trims the component before constructing its label. Lookup can miss issues that the workshop filed under the original label.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/tracker.ts, packages/forge/src/vite/issues/answer.ts
- size: line
- cause: label inputs are normalized only on lookup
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
packages/forge/src/vite/history.ts
packages/forge/src/vite/html.ts
packages/forge/src/vite/index.ts
packages/forge/src/vite/indexFile.ts
packages/forge/src/vite/indexStory.ts
packages/forge/src/vite/isolateReport.ts
packages/forge/src/vite/issues/answer.ts
packages/forge/src/vite/issues/endpoint.ts

<!-- done: 13 findings, files read: 17 -->
