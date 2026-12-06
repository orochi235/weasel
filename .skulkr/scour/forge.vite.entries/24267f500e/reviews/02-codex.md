## Importing one helper adds dependencies from unused sibling helpers
- where: packages/forge/src/vite/componentReach.ts:71 (componentsReachedFrom)
- scenario: A renders the imported helper renderA, while the same helper module exports unused renderB that renders indexed B → A gets an edge to B because the walk visits every import in the helper module. A should reach only the bindings its declaration uses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: helper traversal loses the imported binding
- confidence: sure

## The initial dependency import can overwrite a newer hot update
- where: packages/forge/src/vite/entries.ts:22 (shellEntry)
- scenario: A workshop opens and the source changes during its initial deps.js build → the server returns the pre-edit module and starts the queued rebuild. If the WebSocket update arrives before the browser finishes fetching and evaluating the module, the hot listener installs the new graph and then the import callback overwrites it with the old one. The page stays stale until another graph change.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/depsFeed.ts, packages/forge/src/shell/followEdits.ts
- size: design
- cause: initial response and pushes have no shared ordering at the client
- confidence: likely

## Nested TypeScript value declarations fail to shadow component imports
- where: packages/forge/src/vite/freeNames.ts:32 (lexicalNames)
- scenario: A imports indexed Button, declares a local enum Button inside its render function, and reads Button.Primary → the enum declaration itself is handled, but the later read is counted as a reference to the import. The component graph should omit that edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: runtime TypeScript bindings omitted from lexical scopes
- confidence: sure

## A string-named enum member can be mistaken for an imported value
- where: packages/forge/src/vite/freeNames.ts:63 (tsValues)
- scenario: A file imports a component named Button and has an enum with members `"Button" = 1, Other = Button + 1` → the initializer's enum-member reference is collected as a free use of the imported Button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only identifier enum member names shadow
- confidence: sure

## Git history ignores changes introduced by merge conflict resolution
- where: packages/forge/src/vite/history.ts:122 (load)
- scenario: Two branches modify the same component and a merge resolves the conflict to a third version → the log has a header for the merge but supplies no merge diff by default, so the displayed last modification date and release come from a parent change rather than the merge that produced the current file.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merge commits are walked without file changes
- confidence: sure

## Destructured story exports are missing from the index
- where: packages/forge/src/vite/indexFile.ts:131 (indexProgram)
- scenario: A consumer writes `export const { Primary } = variants` where variants holds a native story or a CSF story object → the runtime loader sees the named export, but neither the workshop index nor forgeTest registers it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration enumeration only accepts identifier patterns
- confidence: sure

## Re-exported stories lose their isolation metadata
- where: packages/forge/src/vite/indexFile.ts:165 (indexProgram)
- scenario: A native showcase imports or re-exports a story whose original declaration sets `isolate: 'needs its own document'` → the loader sees isolation on the story value, but the index reads no story-local spec. The workshop mounts the story in the shared workshop document and forgeTest runs it instead of skipping it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/foreignStories.ts, packages/forge/src/vite/nativeExports.ts
- size: design
- cause: foreign story resolution carries categories but no annotations
- confidence: sure

## A string-keyed CSF2 assignment is ignored by the index
- where: packages/forge/src/vite/indexFile.ts:213 (assignedProps)
- scenario: `Primary['storyName'] = 'Compact'` or `Primary['parameters'] = { forge: { isolate: 'separate document' } }` → the runtime attaches the annotation to the story function, while the index ignores it, losing the display name or mounting the story in the wrong document.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: static computed keys rejected
- confidence: sure

## A sticky CSF filter admits exports that the runtime rejects
- where: packages/forge/src/vite/indexFile.ts:272 (storyFilter)
- scenario: CSF has `includeStories: /Example/y` and its only named story export is `BadExample` → the index removes the sticky flag and includes BadExample, while the loader uses the original regex and rejects it because it cannot match at position zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sticky matching changed to unanchored matching
- confidence: sure

## The union prop list drops variants of a non-shared prop
- where: packages/forge/src/vite/componentProps.ts:16 (propsOf)
- scenario: A component accepts `{ kind: 'a'; size: 'small' } | { kind: 'b'; size: 'large' } | { kind: 'unset' }` → the API table shows size as optional but lists only the first branch's literal. A caller reading it misses a valid value.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiTable.ts, packages/forge/src/vite/propTypes.ts
- size: design
- cause: first member symbol is used for any non-shared prop
- confidence: sure

## A native helper returning metadata through a namespace is mistaken for a story factory
- where: packages/forge/src/vite/foreignStories.ts:67 (foreignStories)
- scenario: A story file exports the result of an imported helper that returns `forge.meta({})`, where `forge` is a namespace import of a project barrel that re-exports Forge's meta → the member call is treated as an unknown possible story and a bogus index entry is emitted, while the loader ignores the meta result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: imported helper scan lacks resolved wrappers
- confidence: sure

## Checkout metadata points to the fetch repository when pushes go to a fork
- where: packages/forge/src/vite/issues/endpoint.ts:117 (serveIssues)
- scenario: A developer clones upstream and sets origin's push URL to their fork. The IssuesAnswer contract describes the repository the checkout pushes to, but the endpoint uses the fetch URL and lists upstream issues and links.
- evidence: read
- severity: low
- fix:
- size: line
- cause: git remote get-url defaults to the fetch URL
- confidence: sure

## Namespace imports hide component dependencies
- where: packages/forge/src/vite/componentReach.ts:60 (componentsReachedFrom)
- scenario: A renders `<parts.Button />` after `import * as parts from './Button'`, where Button is indexed → reference collection keeps only the namespace name, importKey rejects the wildcard, and the helper walk skips Button's component file. A should list Button under the components it uses.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/freeNames.ts, packages/forge/src/vite/moduleInfo.ts, packages/forge/src/vite/bindings.ts
- size: design
- cause: namespace member names are discarded before import resolution
- confidence: sure

## A type assertion hides a component from the dependency graph
- where: packages/forge/src/vite/indexFile.ts:156 (indexProgram)
- scenario: A CSF meta for `Examples/Compact` sets `component: Button as React.ComponentType<Props>` using its imported Button → the runtime still uses Button, but the index emits no componentName and the title fallback finds no import named Compact. The graph and API discovery should follow the Button binding.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts, packages/forge/src/vite/componentOf.ts
- size: function
- cause: component references retain type-only wrappers during name lookup
- confidence: sure

## Overloaded components can lose all automatically generated prop controls
- where: packages/forge/src/vite/componentOf.ts:67 (found)
- scenario: Button declares a public zero-argument overload followed by a public `(props: ButtonProps)` overload to support both default rendering and configured rendering → Forge returns null props as soon as it sees the first signature and never reads the public props the story can provide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the first call signature supplies props
- confidence: sure

## Replacing inherited Forge parameters still isolates the story in the index
- where: packages/forge/src/vite/indexFile.ts:166 (indexProgram)
- scenario: A CSF meta has `parameters: { forge: { isolate: 'sandbox' } }` and one story replaces it with `parameters: { forge: null }` → the runtime parameter merge clears the inherited Forge settings, but the index applies the meta reason anyway and forgeTest skips the story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback loses the distinction between an absent field and a replaced container
- confidence: sure

## A literal CSF helper is listed as a story that cannot load
- where: packages/forge/src/vite/indexFile.ts:163 (indexProgram)
- scenario: A CSF file exports `export const DefaultCount = 3` for another story file to import, alongside an actual story → the index and forgeTest register DefaultCount, but the runtime skips numeric exports. Navigating to it or running its generated test cannot load a story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all selected CSF exports enter the index regardless of statically known value kind
- confidence: sure

## A filename containing a newline can collide with two history cache entries
- where: packages/forge/src/vite/history.ts:162 (read)
- scenario: On macOS or Linux a tracked component is named `A.tsx\nB.tsx`, with a literal newline. Switching the index to instead use the two tracked components A.tsx and B.tsx without changing HEAD or tags reuses history for the previous source set. Both new components lose their histories until the cache is invalidated.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unescaped separator in the source set cache key
- confidence: sure

## A prototype-named component disappears from the initial dependency module
- where: packages/forge/src/vite/depsFeed.ts:96 (createDepsFeed)
- scenario: A story file's title is `__proto__`, which produces valid story IDs → the JSON graph holds an own property under that title, but the generated module evaluates the serialized JSON as an object literal and changes its prototype instead. The initial graph drops the entry while an update delivered as JSON preserves it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON object embedded as JavaScript object literal
- confidence: sure

## Generated test bindings can collide with a story module's own declarations
- where: packages/forge/src/vite/forgeTest.ts:68 (forgeTest)
- scenario: A consuming project declares `const __forge_options = ...` in a valid story module to hold its own fixture settings → forgeTest appends its own top-level declaration using the same name and Vite cannot compile the test file. Generated names should be unused in the input module.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed injected bindings share the user's module scope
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

<!-- done: 20 findings, files read: 17 -->
