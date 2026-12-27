## A local alias of an imported story loses the imported story's metadata
- where: packages/forge/src/vite/indexFile.ts:220 (foreignSpec)
- scenario: Import a named story with a custom name, viewport and `!test` tag, then export it as `export const Demo = alias` where `const alias = importedStory`. Story detection follows the local aliases to the import, but metadata lookup stops at the first identifier and looks up `alias`, which the import resolver never answered. The workshop uses the export-derived name and forgeTest runs a story that opted out.
- evidence: read
- severity: medium
- size: function
- cause: metadata lookup does not follow local bindings
- confidence: sure

## A re-export can overwrite the metadata of a different imported story
- where: packages/forge/src/vite/foreignStories.ts:42 (settled)
- scenario: Import an isolated story as `Demo`, export it as `Primary`, and re-export a different story as `Demo` from another module. Detection uses separate tables for import locals and outward exports, but both answers write their specs under `Demo` in one table. Both entries read the last written spec, so at least one gets the wrong name or isolation.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/indexFile.ts
- size: design
- cause: shared key space for import and re-export specs
- confidence: sure

## Loading a second workshop can leave the first workshop's dependencies stale
- where: packages/forge/src/vite/depsFeed.ts:104 (module)
- scenario: With one workshop holding graph A, open a second while an edit changes the graph to B. If the second workshop's module load reads B and the edit calls redeps during that load, the module returns B and assigns it to depsSent. The queued rebuild also gets B and suppresses the broadcast because it matches depsSent, leaving the first workshop on A.
- evidence: read
- severity: medium
- size: design
- cause: one baseline tracks both individual module responses and broadcasts
- confidence: sure

## Aliasing a namespace hides a component dependency
- where: packages/forge/src/vite/componentReach.ts:100 (walkFile)
- scenario: A listed component imports `* as Parts` from a file that declares another listed component, then uses `const Widgets = Parts` and renders `<Widgets.Button />`. The walk sees `Widgets.Button` and the import `Parts`, but only matches member references beginning with `Parts.`. The fallback whole-file walk refuses to enter the listed component's file and the Button edge is lost.
- evidence: read
- severity: medium
- size: function
- cause: namespace member lookup uses raw local names before alias resolution
- confidence: sure

## A local alias of a namespace component has no API component declaration
- where: packages/forge/src/vite/componentOf.ts:185 (constAliasOf)
- scenario: In a CSF story file import `* as Parts`, set `const Demo = Parts.Button`, and declare the meta component as Demo. The props reader can get the props from Demo's inferred type, but the API reader rejects Demo as local and falls back to a title-based import. For a title such as `Controls/Button` with only Parts imported, the API component declaration is missing.
- evidence: read
- severity: medium
- size: function
- cause: component alias resolution drops property access initializers
- confidence: likely

## Literal isolation inside a story factory is lost at the call site
- where: packages/forge/src/vite/indexFile.ts:190 (indexProgram)
- scenario: Define `function make() { return story({ isolate: 'uses window bounds', render }); }` and export `const Demo = make()` from a native story file. Forge documents calls through functions that return stories, and the filter recognizes Demo. The metadata reader only unwraps calls to Forge's wrappers directly, so the isolation literal is lost and the story takes the inline path or runs in forgeTest's test document.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/foreignStories.ts
- size: design
- cause: factory return analysis yields classification without metadata
- confidence: sure

## CSF2 annotations on an aliased function disappear from the index
- where: packages/forge/src/vite/indexFile.ts:190 (indexProgram)
- scenario: Set `Template.storyName = 'With a heading'` on a CSF2 function and export `const Primary = Template`. The loader reads the annotation from the exported function object. The index looks for assignments on Primary alone and gives the workshop and forgeTest the name Primary.
- evidence: read
- severity: low
- size: function
- cause: annotation lookup uses the exported binding instead of the referenced object
- confidence: sure

## A deletion on a merged side branch cuts off a surviving file's history
- where: packages/forge/src/vite/history.ts:93 (fileDates)
- scenario: Add Button.ts on main, branch from there and delete the file on the side branch, then merge the branch while retaining main's copy. The dense-combined log omits the merge's file status because its copy matches one parent, but includes the side-branch deletion. The backward scan stops following Button.ts at that deletion and never sees the original addition.
- evidence: read
- severity: medium
- size: design
- cause: linear path tracking conflates commits on different parents
- confidence: sure

## A version-like tag can stand in for a release even without a valid version
- where: packages/forge/src/vite/history.ts:112 (versionOf)
- scenario: Tag an internal checkpoint `v1.2.3draft` near the change, with the real release tagged `v1.2.3` farther forward. The version check treats `1.2.3draft` as a release, so releaseRefs does not exclude the checkpoint and the history can tell readers the file shipped in a version that does not exist.
- evidence: read
- severity: low
- size: line
- cause: version suffix permits letters without a prerelease or build separator
- confidence: sure

## Git ref polling misses commits and tags in reftable repositories
- where: packages/forge/src/vite/gitRefs.ts:33 (refsStampOf)
- scenario: Open Forge in a repository initialized using Git's reftable ref storage, then tag a previously committed component version or advance the current branch without touching source. Ref storage changes under reftable, outside the watched and polled loose-ref and packed-ref paths, so an open workshop keeps displaying the old history.
- evidence: read
- severity: low
- size: function
- cause: ref change detection assumes the files storage backend
- confidence: likely

## The issues answer loses the current branch before the first commit
- where: packages/forge/src/vite/issues/endpoint.ts:118 (serveIssues)
- scenario: Initialize a checkout on main and configure a GitHub origin before making the first commit. The branch exists as HEAD's symbolic target, but rev-parse --abbrev-ref HEAD fails without a commit. The issues endpoint reports a null branch, which its answer contract uses for detached HEAD.
- evidence: read
- severity: low
- size: line
- cause: branch discovery requires a resolvable commit
- confidence: sure

## Isolation validation is skipped for a re-exported story in a helper module
- where: packages/forge/src/vite/foreignStories.ts:154 (specOf)
- scenario: Place a story in a shared helper outside the configured story globs, using a computed string such as `isolate: reasonFor('window bounds')`. Re-export it by name from a native story file. The helper's story is recognized, but specOf suppresses the documented literal-only validation error on the assumption that the declaring file will be indexed separately. The re-export gets an inline index entry even though the loaded story requires a separate document.
- evidence: read
- severity: medium
- size: function
- cause: validation assumes every declaring module is indexed directly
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
