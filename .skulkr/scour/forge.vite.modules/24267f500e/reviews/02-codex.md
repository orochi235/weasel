## A type assertion on a default-exported wrapper stops wrapper tracing
- where: packages/forge/src/vite/moduleInfo.ts:110 (moduleInfo)
- scenario: A helper imports forge's `meta` and writes `export default (meta as typeof meta)`. A story imports that helper and passes it `{ title: 'UI/Buttons' }`. The export is mapped to a synthetic local instead of the imported binding, so the index cannot recognize the factory or read the supplied title and uses the path-derived title instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default exports bypass the existing transparent identifier unwrapping
- confidence: sure

## Computed literal namespace picks lose their import identity
- where: packages/forge/src/vite/moduleInfo.ts:58 (moduleInfo)
- scenario: A story names a component obtained via `import * as ui from './ui'; const { ['Button']: Button } = ui`. The component graph has no named import to follow for `Button` and cannot link the component to its declaration, even though the key is statically known and equivalent to `{ Button }`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional rejection of computed destructuring keys
- confidence: sure

## Namespace destructuring is traced to the original import after reassignment
- where: packages/forge/src/vite/moduleInfo.ts:56 (moduleInfo)
- scenario: A story destructures `let { Button } = ui` from an imported namespace and then assigns a local replacement before declaring its meta. The component graph links the story to the imported button despite the meta receiving the local replacement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable bindings modeled as fixed import aliases
- confidence: sure

## Calling an aliased local story factory can hide a valid story
- where: packages/forge/src/vite/nativeExports.ts:143 (mayCallStory)
- scenario: In a native story module, `const make = () => story({ render: () => null }); const alias = make; export const Basic = alias();` returns a branded story. The alias initializer is an identifier, so the call check follows it only as far as deciding that its target is a function literal and rejects the export. Casting the factory initializer can produce the same loss.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callee resolution treats a function's literal identity as its return value
- confidence: sure

## A factory method on an object literal can return a story that is omitted
- where: packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)
- scenario: `const examples = { make: () => story({ render: () => null }) }; export const Basic = examples.make();` produces a branded story. The indexer rejects the call because the receiver is an object literal, without considering what its method returns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: receiver literalness used to classify the method result
- confidence: sure

## Async and generator factories add index entries for values the loader rejects
- where: packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)
- scenario: `const make = async () => story({ render: () => null }); export const Basic = make();` is indexed as a story. The actual export is a promise and the native loader checks its brand directly. A generator with a story in its return statement likewise exports an iterator when called.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: return-expression classification ignores the callable's execution kind
- confidence: sure

## Block-local declarations shadow bindings outside their block during story classification
- where: packages/forge/src/vite/nativeExports.ts:69 (declaredIn)
- scenario: `function make() { { const Object = {}; } return Object.freeze({ dense: true }); } export const settings = make();` is indexed as a possible story because the inner block's `Object` masks the global at the return. The runtime returns an ordinary frozen object that the loader rejects.
- evidence: read
- severity: low
- fix:
- size: design
- cause: block and function scopes flattened into one shadow set
- confidence: sure

## A caller's parameters incorrectly shadow bindings inside a top-level callee
- where: packages/forge/src/vite/nativeExports.ts:180 (mayBeStory)
- scenario: `const formatter = () => ''; function renderSetting() { return formatter(); } function make(formatter: unknown) { return renderSetting(); } export const setting = make(null);` adds an index entry for a string. The caller's scope removes the top-level `formatter` before the analyzer enters `renderSetting`, even though that function resolves it in module scope.
- evidence: read
- severity: low
- fix:
- size: design
- cause: callee analysis uses the calling scope instead of lexical scope
- confidence: sure

## A later enum declaration erases dependencies of earlier members
- where: packages/forge/src/vite/moduleInfo.ts:35 (moduleInfo)
- scenario: A component reads a merged enum declared as `enum Mode { A = first() } enum Mode { B = second() }` with each helper imported. Both initializers run, but storing the second declaration's references replaces the first declaration's set. The component dependency walk misses everything reached through `first`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacing references for a merged runtime binding
- confidence: sure

## Logical AND indexes a story used only as its condition
- where: packages/forge/src/vite/nativeExports.ts:185 (mayBeStory)
- scenario: `const basic = story({ render: () => null }); export const flag = basic && true;` adds a story entry for `flag`. A branded story is truthy, so the AND expression can only hand back its right operand here and the loader rejects the exported boolean.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical operators treated as interchangeable choices of either operand
- confidence: sure

## Object.assign keeps an index entry after the story brand is overwritten
- where: packages/forge/src/vite/nativeExports.ts:132 (objectCallSources)
- scenario: `export const Shared = Object.assign({}, story({ render: () => null }), meta({ title: 'Other' }));` is indexed as a story because one source is a story. Both builders set the same enumerable symbol and the later meta replaces the brand, so the loader rejects the export as a story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overwrite operations classified as an unordered set of sources
- confidence: sure

## Files read only by the index outside the watch roots never trigger a refresh
- where: packages/forge/src/vite/plugin.ts:76 (watchSources)
- scenario: A workshop rooted at `apps/workshop` indexes a story under that root that imports its native meta and story factories from a sibling package outside the root. With the workshop open and that story unopened, Vite has not loaded the import into its client graph. Forge reads the sibling file while resolving the index, but only adds story paths and outside story glob directories to the watcher. Editing that helper to stop exporting the original Forge factories leaves the open index stale.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/storyIndex.ts
- size: function
- cause: traced files are used for invalidation but omitted from watch registration
- confidence: likely

## Overlapping watcher events can restore an older wrapper resolution
- where: packages/forge/src/vite/plugin.ts:85 (watchSources)
- scenario: Two saves of an imported helper arrive while the first asynchronous reindex is still running. Its tracer can already have cached the first helper contents and be waiting on a later Vite resolution. The second reindex can finish first and publish the current answer. The older update can then replace it, since the index checks that the story still exists but has no per-story ordering check.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/storyIndex.ts
- size: function
- cause: asynchronous index updates commit without checking for newer events
- confidence: sure

## Generated controls lose props named __proto__
- where: packages/forge/src/vite/propControls.ts:50 (storyExports)
- scenario: A component has a TypeScript prop named `__proto__`. The reader builds an own enumerable entry, and JSON serialization includes it, but evaluating that JSON as a JavaScript object literal sets the table's prototype instead of creating an own property. The normal control enumeration misses it. The same serialization also loses nested shape fields with that name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON object serialized into JavaScript object literal syntax
- confidence: sure

## Removed stories accumulate in the TypeDoc reload set
- where: packages/forge/src/vite/propControls.ts:156 (propControls)
- scenario: A long-running workshop serves stories whose paths keep changing, such as regenerated stories with unique filenames. Each old path remains in `served` after deletion, and each TypeDoc update revisits the growing set until the server is reconfigured.
- evidence: read
- severity: low
- fix:
- size: function
- cause: served IDs are appended without eviction on unlink
- confidence: sure

## Type-only prop alias edits do not reach the generated controls
- where: packages/forge/src/vite/propTypes.ts:157 (propTable)
- scenario: A component declares `tone: Tone`, with `Tone` imported as a type from a separate workspace file. In controls-only mode the story watches the component's property declaration file but not the alias file. Editing the alias from `'quiet' | 'loud'` to `'quiet' | 'bold'` leaves the old select options served until another edit invalidates the story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency recording follows prop symbols but omits their type declarations
- confidence: sure

## Props without current controls do not register dependencies that could make them editable
- where: packages/forge/src/vite/propTypes.ts:154 (propTable)
- scenario: In controls-only mode a component imports an interface from a separate file via `import type`. Its only prop starts as a callback, so no controls or watched sources are emitted. Changing that prop in the interface to a boolean should install a toggle, but the already-served story does not retransform. Both the reader and the transform need to retain dependencies even for an empty table.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propControls.ts
- size: function
- cause: source registration gated on emitting an editable control
- confidence: sure

## Generated tuple controls let callers violate the tuple length
- where: packages/forge/src/vite/propTypes.ts:229 (shapeOf)
- scenario: A `readonly [number, number]` bounds prop becomes a list control with add and remove actions. Removing one endpoint or adding a third writes a value outside the component's declared type. A component that reads both endpoints gets `undefined` for a missing position.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: homogeneous tuple represented as a variable-length array
- confidence: sure

## A repeated alias can defeat the select's declaration order without a cycle
- where: packages/forge/src/vite/propTypes.ts:263 (writtenOrder)
- scenario: Given `type Shared = 'quiet'; type Left = 'soft' | Shared; type Right = Shared | 'loud';`, a prop of type `Left | Right` has the written order soft, quiet, loud. The second branch revisits the same alias node, causing the entire order read to fail and leaving the options to compiler union order, which can differ.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visited nodes tracked across sibling branches instead of the active recursion path
- confidence: sure

## Prop reading keeps old compiler options after tsconfig changes
- where: packages/forge/src/vite/propTypes.ts:63 (createPropReader)
- scenario: A running workshop reads a component's prop type through a `compilerOptions.paths` alias. The developer retargets the alias in tsconfig and then edits the story to force a new transform. The same reader still supplies its original compiler options, so the generated controls and API can describe the old target until the server is reconfigured.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/propControls.ts
- size: function
- cause: compiler configuration captured once for the reader's lifetime
- confidence: sure

## Files read

packages/forge/src/vite/moduleInfo.ts
packages/forge/src/vite/nativeExports.ts
packages/forge/src/vite/ownEntries.ts
packages/forge/src/vite/ownKeys.ts
packages/forge/src/vite/packageName.ts
packages/forge/src/vite/plugin.ts
packages/forge/src/vite/posixPath.ts
packages/forge/src/vite/propControls.ts
packages/forge/src/vite/propTypes.ts

<!-- done: 20 findings, files read: 9 -->
