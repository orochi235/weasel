## Calling a local alias of a story factory drops the story from the index
- where: packages/forge/src/vite/nativeExports.ts:143 (mayCallStory)
- scenario: A native story file declares `function make() { return story({ render }); }`, then `const factory = make; export const Example = factory();` → the callee's initializer is an identifier and the literal check follows it to a function declaration, classifies it as a literal, and rejects the export. Calling through the alias should retain the story.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: callee aliases pass through value classification instead of function return analysis
- confidence: sure

## A block-local declaration makes unrelated returns look like stories
- where: packages/forge/src/vite/nativeExports.ts:98 (scopeInside)
- scenario: A native story file has `const label = 'Preview'; function make(flag) { if (flag) { const label = 'Other'; console.log(label); } return label; } export const DisplayLabel = make(false);` → the inner block's binding hides the top-level string throughout the function in Forge's analysis, so the index includes an export that always returns a string. The outer return should resolve the top-level binding.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: block and catch bindings flattened into function scope
- confidence: sure

## A default export wrapped in a type assertion loses its import identity
- where: packages/forge/src/vite/moduleInfo.ts:109 (moduleInfo)
- scenario: A helper module uses `import { story } from '@weasel-js/forge'; export default story as typeof story;` and a native story file imports and calls that default → the tracer stops at the helper's synthetic default binding, so Forge cannot recognize the call as its story wrapper and extract its literal fields. A type assertion should preserve the identity of the imported function.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: default export handling ignores type-only wrappers around identifiers
- confidence: sure

## A reassigned namespace destructure still resolves to the original member
- where: packages/forge/src/vite/moduleInfo.ts:62 (moduleInfo)
- scenario: A helper uses `import * as forge from '@weasel-js/forge'; let { story: make } = forge; make = () => ({}); export { make };` in JavaScript → a consumer calling `make` is treated as calling Forge's story wrapper, although the exported function returns a plain object. The tracer should avoid claiming the original member's identity for a reassigned binding.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: namespace destructures are treated as import aliases regardless of mutation
- confidence: sure

## Async and generator factories put non-story values in the story index
- where: packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)
- scenario: With a native meta, export `Example = make()` where `async function make() { return story({ render }); }` → the return-expression check adds Example to the index, but the loader receives a promise with no story brand. A generator returning the same expression supplies an iterator and fails the same way.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: function analysis ignores asynchronous and generator call results
- confidence: sure

## Rapid helper saves can restore an obsolete index
- where: packages/forge/src/vite/plugin.ts:78 (watchSources)
- scenario: A helper used by a story is saved twice while Vite import resolution is in flight. The first watcher event reads the older helper into its tracer, the second event completes with the latest wrapper identity, then the first resolver returns → the earlier event can write its obsolete identity and send a stale index after the newer event. The index should settle on the second save.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/storyIndex.ts
- size: function
- cause: concurrent reindex passes publish results without checking event order
- confidence: likely

## Generated controls lose an own prop named __proto__
- where: packages/forge/src/vite/propControls.ts:50 (storyExports)
- scenario: A component declares a string prop named `__proto__` → the reader correctly stores an own descriptor, but the emitted JavaScript object literal interprets the JSON key as a prototype setter. The imported table has no own entry for that prop, so the inferred text control is lost. The same encoding affects nested shape maps.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: JSON object text is evaluated as JavaScript object-literal syntax
- confidence: sure

## Deleted stories accumulate in the TypeDoc reload set
- where: packages/forge/src/vite/propControls.ts:156 (propControls)
- scenario: In a long-running Forge server with default API settings, repeatedly rename an opened story and open it under each new name → every former module ID remains in the set until the server restarts, and each TypeDoc write walks the accumulated IDs. The set should retain only eligible story modules.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: served IDs are added without pruning on story removal
- confidence: sure

## The prop reader omits ambient declarations from the project's file set
- where: packages/forge/src/vite/propTypes.ts:79 (createPropReader)
- scenario: A project's tsconfig includes `src/globals.d.ts`, which defines an ambient `type Tone = 'quiet' | 'loud'`. A component uses `Tone` without importing it and the project typechecks → the Forge language service only roots story files, so the unreferenced ambient declaration is absent and the inferred options disappear. The reader should resolve the type against the same declaration files as the project.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: config file roots are discarded
- confidence: sure

## Changing tsconfig path mappings leaves the type reader on the old mapping
- where: packages/forge/src/vite/propTypes.ts:73 (createPropReader)
- scenario: With Forge serving, change a tsconfig `paths` entry to point at a replacement component with different props, then edit the story to force a transform → the existing language service still returns the initially captured compiler options and resolves against the old mapping. A fresh story transform should use the new config.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propControls.ts
- size: function
- cause: reader lifetime outlasts the compiler options it captured
- confidence: sure

## Imported scalar type aliases are absent from the controls watch dependencies
- where: packages/forge/src/vite/propTypes.ts:157 (propTable)
- scenario: With `api: false`, a story's component declares `tone: Tone` and imports `Tone` as a type from another file. Changing that file from `'quiet' | 'loud'` to `'quiet' | 'bold'` → the generated control watches the component's prop declaration but not the alias file that supplied its options. With the type-only import absent from Vite's runtime graph, the open story keeps the old options. The controls transform should watch the alias source.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: watched files are derived from property declarations and omit scalar type dependencies
- confidence: sure

## Tuple controls let authors change the tuple's required length
- where: packages/forge/src/vite/propTypes.ts:233 (shapeOf)
- scenario: A CSF story provides `bounds: [0, 100]` for a component prop typed `readonly [number, number]` → Forge emits an array shape and the renderer builds a list editor that can add or remove entries, allowing a component to receive `[0]` and read an undefined upper bound. Editing this prop should preserve its two slots.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: fixed-length tuple collapsed into a variable-length list
- confidence: sure

## A factory method on an object literal can produce a story that Forge drops
- where: packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)
- scenario: A file with a native meta declares `const factory = { make() { return story({ render }); } }; export const Example = factory.make();` → the receiver is a literal object, so the method call is rejected without reading its body. Example is a branded story and should be indexed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: receiver literalness is used to infer what a method returns
- confidence: sure

## A namespace member assigned to a constant loses its wrapper identity
- where: packages/forge/src/vite/moduleInfo.ts:49 (moduleInfo)
- scenario: A project helper uses `import * as forge from '@weasel-js/forge'; export const makeMeta = forge.meta;` and a story uses `export default makeMeta({ title: 'Buttons' });` → the tracer stops at the local `makeMeta` binding and indexing falls back to a generated title. The same namespace export supplied through destructuring resolves to Forge's wrapper. A constant initialized from the same namespace member should preserve its identity.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: import origin tracking handles destructuring but omits member reads
- confidence: sure

## A prop present in only some union variants gets the first variant's options
- where: packages/forge/src/vite/propTypes.ts:148 (propTable)
- scenario: A component takes `{ kind: 'a'; tone: 'quiet' | 'loud' } | { kind: 'b'; tone: 'soft' | 'bold' } | { kind: 'c'; size: number }`. A story for variant b supplies `tone: 'soft'` → the reader builds the tone control from the first variant's symbol, and its options offer only quiet and loud. The generated control should account for the declarations of tone in both variants that have it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentProps.ts
- size: function
- cause: a union prop missing from one variant is represented by its first declaration only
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
<!-- done: 15 findings, files read: 9 -->
