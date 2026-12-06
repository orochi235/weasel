## Dependencies include components used only by unrelated helper exports
- where: packages/forge/src/vite/componentReach.ts:71 (componentsReachedFrom)
- scenario: A component imports `format` from a sibling helper file. That file also exports an unrelated helper that imports and renders a documented Button. Walking the file with null roots visits the Button import even though the imported `format` binding never reaches it, so Forge lists Button as a dependency.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: helper traversal drops the imported binding
- confidence: sure

## Overlapping deps module loads can release a deferred rebuild early
- where: packages/forge/src/vite/depsFeed.ts:99 (createDepsFeed)
- scenario: Two clients load deps.js concurrently and an edit arrives during both builds. The first completion clears `serving` and starts processing the edit while the other load can still return its pre-edit snapshot. If the rebuild completes first, the second load overwrites `depsSent` with the stale graph and can install it in the client.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single boolean tracks overlapping loads
- confidence: likely

## History loses a rename when another file takes the vacated name in the same commit
- where: packages/forge/src/vite/history.ts:79 (fileDates)
- scenario: One commit moves A.ts to B.ts and C.ts to A.ts, and Git reports both renames in that order. Forge first follows B.ts back to A.ts, overwriting the mapping for today's A.ts. Processing C.ts to A.ts then attributes that rename to B.ts. Both dates should follow their own files across the commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rename lookups and updates share the same per-commit map
- confidence: sure

## Block-local enums can create phantom component dependencies
- where: packages/forge/src/vite/freeNames.ts:31 (lexicalNames)
- scenario: A component file imports a documented Status component and one of its functions declares a local `enum Status { Ready }` before reading `Status.Ready`. The enum initializer scope knows the local name, but the enclosing block does not. The reference is attributed to the imported component and creates a dependency that the function never uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: runtime TypeScript declarations omitted from block scope
- confidence: sure

## A prop on several union branches loses all but its first type
- where: packages/forge/src/vite/componentProps.ts:14 (propsOf)
- scenario: A component takes `{ kind: 'a'; size: 'small' } | { kind: 'b'; size: 'large' } | { kind: 'auto' }`. Since size is absent from the third branch, Forge emits the first size symbol alone. The API table and generated controls consequently omit the valid `'large'` choice.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts, packages/forge/src/vite/propTypes.ts
- size: design
- cause: nonshared props keep only the first branch symbol
- confidence: sure

## Prop extraction drops later component overloads
- where: packages/forge/src/vite/componentOf.ts:67 (found)
- scenario: A component overload accepts `{ href: string }` and a second accepts `{ onClick: () => void; disabled?: boolean }`. Both are usable in JSX, but Forge inspects only the first call signature, omitting the second overload's props from the API table and its boolean control from CSF.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentProps.ts, packages/forge/src/vite/apiTable.ts, packages/forge/src/vite/propTypes.ts
- size: design
- cause: first call signature selected unconditionally
- confidence: sure

## Rendering a component through a namespace import drops the dependency edge
- where: packages/forge/src/vite/componentReach.ts:60 (componentsReachedFrom)
- scenario: A documented Card renders `<Widgets.Button />` after `import * as Widgets from './Button'`, where Button is also documented. Reference collection keeps only Widgets, importKey cannot resolve a namespace to a single binding, and the fallback skips the Button component file. Card's graph omits Button.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/moduleInfo.ts, packages/forge/src/vite/bindings.ts
- size: design
- cause: namespace members are discarded before binding resolution
- confidence: sure

## Star-reexported stories never reach the workshop or browser tests
- where: packages/forge/src/vite/indexFile.ts:126 (indexProgram)
- scenario: A matching story file defines native meta and uses `export * from './examples'`, where examples exports branded stories. The runtime loader enumerates these exports, but indexing ignores ExportAllDeclaration entirely. The workshop has no entries for them and forgeTest registers a skipped no-stories test if there are no other stories.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexStory.ts, packages/forge/src/vite/foreignStories.ts
- size: design
- cause: export collection handles only explicitly named exports
- confidence: sure

## CSF stories remain isolated in the index after clearing the inherited Forge parameters
- where: packages/forge/src/vite/indexFile.ts:166 (indexProgram)
- scenario: CSF meta sets `parameters: { forge: { isolate: 'whole file' } }`, and one story uses `parameters: { forge: null }`. The runtime parameter merge replaces the meta's Forge object and loads the story without isolation. The index falls back to the meta reason and forgeTest skips the story as isolated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: isolation fallback does not model parameter replacement
- confidence: sure

## Bracket-notation CSF2 annotations are absent from the index
- where: packages/forge/src/vite/indexFile.ts:213 (assignedProps)
- scenario: A CSF2 render function has `Primary['storyName'] = 'Keyboard navigation'` or `Primary['parameters'] = { forge: { isolate: 'fresh page' } }`. Runtime loads these as the same properties as dot assignments, but Forge's index filters out every computed assignment. The tree uses the wrong name or forgeTest attempts to run a story that requires isolation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: literal computed property assignments are skipped
- confidence: sure

## Native code is classified against a different source snapshot from the one indexed
- where: packages/forge/src/vite/indexStory.ts:42 (indexStoryResolved)
- scenario: A Vite pre-transform replaces a native story file's imported helper module while retaining the helper's local name. The original source on disk exports a non-story through that name and the transformed version exports a real story. ForgeTest indexes the transformed code, but its foreign classification reads the original module from disk, so it discards the real export and never tests it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/wrappers.ts
- size: function
- cause: resolver rereads the entry instead of using the supplied source
- confidence: sure

## A reassigned native export is classified by its obsolete initializer
- where: packages/forge/src/vite/indexFile.ts:131 (indexProgram)
- scenario: A native file declares `export let Primary = null; Primary = story({ render: () => null });`. At module load Primary is a branded story, but the direct declaration path passes the null initializer to the native filter and leaves the story out. The opposite reassignment, from a story to null, leaves a broken entry behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct export classification bypasses the binding reader's reassignment handling
- confidence: sure

## A CSF helper constant is offered as a runnable story
- where: packages/forge/src/vite/indexFile.ts:163 (indexProgram)
- scenario: A CSF file exports a normal story and an exported numeric constant used by its play function, with no include or exclude filter. Forge adds both to its index and generates a test for the constant, although the CSF runtime explicitly skips primitive exports and can never load that entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSF indexing skips runtime value eligibility checks
- confidence: sure

## Issue lookup and filing use the fetch repository when origin has a separate push URL
- where: packages/forge/src/vite/issues/endpoint.ts:117 (serveIssues)
- scenario: A contributor fetches origin from an upstream GitHub repository and sets its push URL to their fork. The endpoint queries the upstream and offers an upstream issue link, even though the IssuesAnswer describes the repository the checkout pushes to.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remote get-url defaults to fetch URLs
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
packages/forge/src/vite/history.ts
packages/forge/src/vite/html.ts
packages/forge/src/vite/index.ts
packages/forge/src/vite/indexFile.ts
packages/forge/src/vite/indexStory.ts
packages/forge/src/vite/isolateReport.ts
packages/forge/src/vite/issues/answer.ts
packages/forge/src/vite/issues/endpoint.ts

<!-- done: 14 findings, files read: 17 -->
