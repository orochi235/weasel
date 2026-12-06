## Props present in several union variants lose all but the first variant's type
- where: packages/forge/src/vite/componentProps.ts:16 (propsOf)
- scenario: A component takes a union of three variants, two with a `value` prop and one without. If the two declare different literal types for `value`, the controls see only the first declaration's choices instead of the choices from both variants that accept the prop.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/vite/apiTable.ts
- size: function
- cause: first symbol wins for non-shared props
- confidence: sure

## Props extraction ignores later callable component variants
- where: packages/forge/src/vite/componentOf.ts:66 (found)
- scenario: A story documents a component selected from two functions with distinct props. TypeScript reports a union of callable types, but Forge returns the first signature's props and omits the other component's props from its controls.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts
- size: function
- cause: early return from signature loop
- confidence: sure

## Namespace imports omit component dependencies
- where: packages/forge/src/vite/componentReach.ts:60 (componentsReachedFrom)
- scenario: A component renders `<Widgets.Button />` after `import * as Widgets from './Button'`. Even when Button is a tracked component, the graph omits it because the import is recorded as `*`, and the fallback explicitly skips Button's declaring file.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/moduleInfo.ts
- size: design
- cause: member identity lost before import resolution
- confidence: sure

## Importing a helper attributes its unrelated exports' dependencies to the component
- where: packages/forge/src/vite/componentReach.ts:71 (componentsReachedFrom)
- scenario: A component imports `formatLabel` from a sibling helpers file that also exports an unrelated function rendering a tracked Button. The graph says the component uses Button because walking the helper visits every import, even though `formatLabel` never reaches Button.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: function
- cause: helper traversal discards the imported binding
- confidence: sure

## An older dependency rebuild can publish after a fresh module load
- where: packages/forge/src/vite/depsFeed.ts:76 (createDepsFeed)
- scenario: An edit starts a dependency rebuild that pauses awaiting history. A subsequent request for deps.js completes with a newer graph. When the original rebuild resumes, its generation still matches and its JSON differs, so it broadcasts the older graph over the newer one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generation tracks root changes only
- confidence: sure

## Overlapping dependency module requests lose edit tracking
- where: packages/forge/src/vite/depsFeed.ts:99 (createDepsFeed)
- scenario: Two callers build deps.js concurrently. The first completion clears `serving` while the second still holds a snapshot. An edit then launches a push immediately. If the slower module load finishes after that push it serves the stale snapshot, with no deferred rebuild to correct it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: concurrent requests share one boolean
- confidence: sure

## Native stories returned by a type-asserted imported factory are dropped
- where: packages/forge/src/vite/foreignStories.ts:74 (foreignStories)
- scenario: A helper exports `const makeStory = (() => story({ render: () => null })) as () => StorySpec`. A native story file imports `makeStory` and exports `makeStory()`. Following the export yields the assertion expression, and `mayCallStory` classifies the function expression beneath it as a literal without inspecting its return. The valid story vanishes.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: function
- cause: factory assertions are classified without unwrapping
- confidence: sure

## Block-local TypeScript enums become component dependency edges
- where: packages/forge/src/vite/freeNames.ts:32 (lexicalNames)
- scenario: A component's function body declares a local enum named `Status` and reads `Status.Ready`. If the file also imports a documented component named Status for another declaration, the graph incorrectly says this component uses the imported Status.
- evidence: read
- severity: low
- fix:
- size: line
- cause: value-bearing TypeScript declarations missing from lexical scope
- confidence: sure

## Merge-only file changes never enter component history
- where: packages/forge/src/vite/history.ts:122 (createHistoryReader)
- scenario: A component is modified while resolving a merge conflict, with its final contents differing from both parents. The log invocation has no merge diff option, so the merge contributes no file status. Forge reports an older last-modified date and can say the current file was shipped by an earlier tag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default git log suppresses merge diffs
- confidence: sure

## Component history cache misses changes to a package's release-tag namespace
- where: packages/forge/src/vite/history.ts:163 (createHistoryReader)
- scenario: An author edits the package name in package.json, leaving the component source paths, HEAD and tags unchanged, then refreshes its dossier. The reader still returns the old package's release associations even though a fresh read selects tag patterns using the new package name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache key omits working-tree package metadata
- confidence: sure

## CSF primitive helpers become phantom stories and failing browser tests
- where: packages/forge/src/vite/indexFile.ts:163 (indexProgram)
- scenario: A CSF file exports `const delay = 100` alongside a real story. Without an explicit excludeStories, the index lists Delay and forgeTest registers it. The CSF loader skips primitive exports, so selecting or running Delay cannot find a loaded story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSF indexing applies no value-shape check
- confidence: sure

## A reassigned native story export is classified from its obsolete initializer
- where: packages/forge/src/vite/indexFile.ts:131 (indexProgram)
- scenario: A native module exports `let Primary = 0` and then sets `Primary = story({ render: () => null })` at top level. The loader sees a valid story but the index drops it as a numeric literal. Exporting the same variable via a separate export list uses the bindings table and retains the story.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inline exports bypass the reassignment-aware binding lookup
- confidence: sure

## Destructured story exports are absent from the index
- where: packages/forge/src/vite/indexFile.ts:131 (indexProgram)
- scenario: A shared module supplies `examples` and a story file uses `export const { Primary, Secondary } = examples`. Both are valid module exports the loader can render, but none are handed to the index because the declarator ID is an object pattern.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: export collection handles identifier declarators only
- confidence: sure

## Re-exported CSF defaults lose their story filters and title
- where: packages/forge/src/vite/indexFile.ts:122 (indexProgram)
- scenario: Several CSF files share a meta object through `export { default } from './settings'`. The runtime loads its includeStories and excludes helpers, but the index has no meta node and lists the helpers under an auto title. forgeTest then attempts to run the filtered exports.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexStory.ts, packages/forge/src/vite/wrappers.ts
- size: design
- cause: remote defaults are detected as present but never read
- confidence: sure

## Sticky CSF story filters change meaning in the index
- where: packages/forge/src/vite/indexFile.ts:272 (storyFilter)
- scenario: `includeStories: /Primary/y` should match Primary at position zero only. The index drops the sticky flag, so it also lists SecondaryPrimary, which the runtime loader rejects when its regex starts at zero.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: removing sticky changes the match position
- confidence: sure

## A CSF story disabling inherited Forge parameters is still counted as isolated
- where: packages/forge/src/vite/indexFile.ts:166 (indexProgram)
- scenario: A CSF meta has `parameters.forge.isolate: 'uses the window'` and one story supplies `parameters: { forge: null }`. The runtime replaces the inherited Forge parameters and loads the story without isolation. The index inherits the old reason and forgeTest skips the story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: index falls back to meta without merging parameter overrides
- confidence: sure

## A const alias of Forge's meta resolves for story indexing but loses the component API
- where: packages/forge/src/vite/componentOf.ts:142 (calleeKind)
- scenario: A project helper imports Forge's `meta` and exports `const define = meta`. A story uses `const spec = { title: 'ui/Overview', component: Button }; export default define(spec)`. The index's resolver follows the const alias, but TypeScript presents `define` as a variable symbol. The API reader misses the wrapper and falls back to the title's last segment, so Button loses its API.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checker alias resolution only follows import and export aliases
- confidence: sure

## Casts on component values hide explicitly named components from the dependency graph
- where: packages/forge/src/vite/indexFile.ts:156 (indexProgram)
- scenario: An author uses `component: Button as React.ComponentType<ButtonProps>` in a story titled `ui/Buttons/Overview`. The loader renders Button, but the index's dotted-name reader rejects the cast and the title fallback cannot find Button. The TypeScript API reader rejects the same expression.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentOf.ts, packages/forge/src/vite/ast.ts
- size: function
- cause: component reference lookup does not unwrap type-only expressions
- confidence: sure

## Namespace-qualified helper calls produce phantom native stories
- where: packages/forge/src/vite/foreignStories.ts:85 (foreignStories)
- scenario: A native story file imports `* as helpers` from a local module and exports `const rows = helpers.makeRows()`, where makeRows returns an array. The classifier never asks what the namespace member returns, and the foreign resolver cannot answer namespace members. Rows appears in the index as a story even though the runtime skips the array. Using a named import filters the same helper out.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: function
- cause: member calls bypass the foreign factory classification
- confidence: sure

## Star re-exports omit valid stories
- where: packages/forge/src/vite/indexFile.ts:126 (indexProgram)
- scenario: A file defines a meta and uses `export * from './sharedStories'` to reuse named story objects. The runtime can load these named module exports, but the index ignores the export-all declaration and forgeTest reports no stories.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexStory.ts, packages/forge/src/vite/foreignStories.ts, packages/forge/src/vite/wrappers.ts
- size: design
- cause: export collection has no expansion for export-all declarations
- confidence: sure

## An unrelated version-like tag can hide the release that shipped a component
- where: packages/forge/src/vite/history.ts:134 (createHistoryReader)
- scenario: The commit adding a component is tagged `v2-preview`, and a later release containing it is tagged `v2.0.0`. Both tags are admitted to name-rev, which can prefer the exact preview tag. Forge subsequently rejects that name and reports the creation as unreleased even though the valid release exists.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release tag validation happens after tag selection
- confidence: sure

## Stories under nested lab folders lose the lab naming exemption
- where: packages/forge/src/vite/folderTitles.ts:36 (folderTitles)
- scenario: A component author organizes a lab story as `components/Slider/lab/pointer/Drag.stories.tsx` and gives it the allowed title `ui/Slider`. The report requires Drag to match the component or an export because the full suffix is `lab/pointer`, although the story sits under the component's lab directory.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lab detection compares the complete directory suffix
- confidence: sure

## Issue listing and filing use different labels for the same component
- where: packages/forge/src/vite/issues/endpoint.ts:166 (serveIssues)
- scenario: A native story uses the title `'UI/ Button'` with no explicit component. The issue panel uses the final title segment. The filing URL uses `forge: Button`, but the listing endpoint trims the component and queries `forge:Button`. A filed issue bearing the first label is absent from the component's list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint normalizes the title independently of issue filing
- confidence: sure

## Static workshop builds try to fetch the dev-only issues endpoint
- where: packages/forge/src/vite/entries.ts:18 (shellEntry)
- scenario: An author serves a production build from a static host and focuses a story. The build passes an issues base to the workshop, so the Issues panel calls the dev-only endpoint and reports a request failure. The shell already supports an absent issues base to show the panel's disconnected state.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/virtualModules.ts, packages/forge/src/vite/plugin.ts
- size: function
- cause: generated entry always enables dev-server issue tracking
- confidence: sure

## Bracket-notation CSF2 annotations disappear from the index
- where: packages/forge/src/vite/indexFile.ts:213 (assignedProps)
- scenario: A CSF2 story sets `Primary['storyName'] = 'Save the form'`. The loaded trial uses Save the form, but the index and browser test use Primary because the assignment collector ignores every computed member even when its key is a string literal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: literal bracket keys are discarded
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

<!-- done: 25 findings, files read: 17 -->
