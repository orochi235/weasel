## Serving a new page can suppress the dependency update owed to existing pages
- where: packages/forge/src/vite/depsFeed.ts:104 (module)
- scenario: Page A holds graph X. During page B's deps.js build, a source edit changes the graph to Y and queues a refresh. If the module build already sees Y, it returns Y to page B and records Y as sent. The refresh sees the same Y and skips its broadcast, leaving page A on X.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one comparison baseline for HTTP responses and broadcasts
- confidence: sure

## Imported stories lose their indexed spec when exported through a local constant
- where: packages/forge/src/vite/indexFile.ts:220 (foreignSpec)
- scenario: Import an isolated story as Shared, then declare export const Preview = alias with const alias = Shared. Native story detection follows both identifiers and resolves Shared, but the spec lookup asks for alias. The workshop lists Preview with its fallback name and renders it inline instead of using the iframe required by Shared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spec lookup stops before the binding traversal used for detection
- confidence: sure

## Re-exported story specs can overwrite specs for unrelated imports
- where: packages/forge/src/vite/foreignStories.ts:42 (settled)
- scenario: Import Shared from ./a, export const Preview = Shared, and separately re-export a different story as Shared from ./b. The two modules give their stories different isolate reasons or viewports. Detection tracks the value and re-export separately, but both index entries read the same last-written specs.Shared.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: import locals and exported names share a spec key space
- confidence: sure

## Renamed namespace wrappers in helpers are classified differently from direct imports
- where: packages/forge/src/vite/foreignStories.ts:111 (wrappersIn)
- scenario: A barrel exports forge's meta as settings. A helper imports the barrel as a namespace and returns barrel.settings({}), and a native story file exports the helper's result alongside valid stories. The index lists the meta result as a story because the helper only checks namespace members literally named meta and story. The runtime skips it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: namespace member lookup uses fixed names instead of referenced members
- confidence: sure

## A documented literal isolation reason disappears across a story factory
- where: packages/forge/src/vite/foreignStories.ts:90 (declared)
- scenario: An imported makeDialog function returns story({ isolate: 'uses the window edge', render: renderDialog }), and the story file exports Dialog = makeDialog(). The index determines that Dialog is a story but sends no spec for calls. The workshop uses an inline host and forgeTest runs it despite the literal isolation reason.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/vite/nativeExports.ts
- size: design
- cause: the foreign call result retains only story classification
- confidence: sure

## CSF2 annotations disappear when the story is exported through a local alias
- where: packages/forge/src/vite/indexFile.ts:190 (indexProgram)
- scenario: Declare const Primary = () => null, set Primary.storyName = 'Default button', then export const Preview = Primary. Both names reference the same function at runtime. The index reads only annotations directly assigned to Preview, so the navigation and generated test are named Preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: annotations are attached to the export spelling instead of the aliased value
- confidence: sure

## The component graph loses a dependency when a namespace import is aliased locally
- where: packages/forge/src/vite/componentReach.ts:100 (walkFile)
- scenario: A component module imports * as Parts from './components', aliases it as const UI = Parts, then renders <UI.Button />. If that barrel re-exports listed components by name, the reach walk attempts a whole-file scan instead of following Button. It can report every named re-export, including components the declaration never reads. If the barrel uses export * it reports none.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: member references are matched against the import spelling without resolving local aliases
- confidence: sure

## A local alias of forge's meta function makes the index treat native exports as CSF
- where: packages/forge/src/vite/indexFile.ts:182 (indexProgram)
- scenario: Import meta and story from forge, declare const define = meta, and write export default define({ title: 'UI/Button' }). The runtime sees a native meta. The static reader sees an unrecognized callee, drops the literal title, and applies CSF export filtering, listing an exported helper object that the runtime ignores.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts
- size: function
- cause: local alias resolution follows whole expressions but stops at callees
- confidence: sure

## Native story classification skips namespace member imports
- where: packages/forge/src/vite/foreignStories.ts:123 (asking)
- scenario: A native file imports * as helpers from './helpers' and exports const rows = helpers.makeRows(), where makeRows returns an array. The index lists rows as a story. Changing the import to import { makeRows } from './helpers' correctly excludes it, with identical runtime exports.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: design
- cause: the foreign query protocol follows named imports but has no member query
- confidence: sure

## A separately exported destructured story loses its literal annotations
- where: packages/forge/src/vite/indexFile.ts:161 (indexProgram)
- scenario: Write const { Compact } = { Compact: story({ name: 'Small panel', isolate: 'uses window size', render: renderPanel }) }; export { Compact }. The index reads the binding as an opaque variable declarator and loses both fields, although writing export on the const declaration preserves them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destructuring value extraction only runs for inline exports
- confidence: sure

## Square-bracket component references lose their API table
- where: packages/forge/src/vite/componentOf.ts:125 (nodeAt)
- scenario: A story with title UI/Overview names component: Parts['Button'] using a namespace import. The index and dependency graph resolve Parts.Button, but the TypeScript lookup refuses the ElementAccessExpression. With no import named Overview, the API table has no component even though dot notation documents Button correctly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the TypeScript node matcher omits static element access
- confidence: sure

## Explicit generic component specialization is lost in the inferred controls
- where: packages/forge/src/vite/componentOf.ts:109 (assigned)
- scenario: For an imported Picker<T> with props { value: T }, a story names component: Picker<'small' | 'large'>. The component expression type supplies those two values, but the reader strips its type arguments and inspects the original generic symbol. The value control loses the two choices.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: declaration identity is used in place of the instantiated expression type
- confidence: sure

## A merged side-branch deletion can erase the retained file's history
- where: packages/forge/src/vite/history.ts:93 (fileDates)
- scenario: A base commit adds Button.tsx. A feature branch deletes it, and a later merge keeps the main branch's copy. The dense combined log omits the retained path at the merge because it matches one parent, then the side branch's D entry removes Button.tsx from the names being followed before the base addition is read. The component remains committed at HEAD but has no creation history.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one mutable path map for a log traversing multiple parents
- confidence: sure

## Moving refs in a reftable repository does not refresh open workshops
- where: packages/forge/src/vite/gitRefs.ts:33 (refsStampOf)
- scenario: Start Forge in a Git repository initialized with --ref-format=reftable and commit on the current branch or add a release tag. Git changes the reftable data while the symbolic HEAD and the loose ref paths stay the same. The watcher and its polling fallback never observe the change, leaving the component history stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ref stamps cover only the files backend
- confidence: likely

## Issue lookup rejects component names that issue filing accepts
- where: packages/forge/src/vite/issues/endpoint.ts:169 (serveIssues)
- scenario: A story without a component uses the title UI/Search, Filter and Sort. The issues panel uses that last segment and the issue label builder accepts it, but the listing endpoint rejects the same URL-encoded component with a 400. The user cannot use the panel to look up issues for that story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/issues/answer.ts, packages/forge/src/shell/issues/tracker.ts
- size: design
- cause: filing and lookup apply different label constraints
- confidence: sure

## An indirect default re-export loses the warning about unread story metadata
- where: packages/forge/src/vite/indexFile.ts:168 (indexProgram)
- scenario: Change export { default } from './settings' to import settings from './settings'; export { settings as default }. The index still cannot read the exported title or filters, but only the first spelling triggers the unread-meta warning documented for this case.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unread detection checks the export statement for a source and misses imported locals
- confidence: sure

## Version lookup treats ordinary non-release tag suffixes as versions
- where: packages/forge/src/vite/history.ts:112 (versionOf)
- scenario: A maintainer marks a checkout with the Git tag v1.2.3_backup. The tag passes versionOf despite failing the release version format, is admitted to name-rev, and can win over the release tag and appear as a component's version.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the version suffix accepts arbitrary word characters without a semver separator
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

<!-- done: 17 findings, files read: 19 -->
