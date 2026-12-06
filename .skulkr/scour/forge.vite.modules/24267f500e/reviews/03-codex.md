## A native story disappears when its local factory is aliased
- where: packages/forge/src/vite/nativeExports.ts:143 (mayCallStory)
- scenario: Define `const make = () => story({}); const build = make; export const Basic = build();`. The call resolves to the identifier `make`, which is classified as a literal function by `isLiteralValue`. Forge omits Basic even though calling build returns a branded story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: function
- cause: callee aliases bypass return analysis
- confidence: sure

## A block-local name can hide the Forge wrapper outside its block
- where: packages/forge/src/vite/nativeExports.ts:98 (scopeInside)
- scenario: Import Forge's `meta` and define `function make() { if (flag) { const meta = other; } return meta({}); } export const Helper = make();`. The block-local meta removes the imported wrapper from the entire function scope. The return is treated as an unknown call, so the native index advertises a story for a value produced by meta.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/nativeExports.ts
- size: design
- cause: block-scoped declarations flattened into function scope
- confidence: sure

## Async and generator factories can add unrenderable native stories to the index
- where: packages/forge/src/vite/nativeExports.ts:137 (mayReturnStory)
- scenario: Define `async function make() { return story({}); } export const Basic = make();`. Forge sees a story return and indexes Basic, while its export is a Promise with no story brand. A generator returning a story similarly exports an iterator.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: line
- cause: function return analysis ignores async and generator flags
- confidence: sure

## A reassigned namespace pick still traces to the original component
- where: packages/forge/src/vite/moduleInfo.ts:56 (moduleInfo)
- scenario: A module starts with `let { Button } = widgets;` from a namespace import, then assigns `Button = CustomButton` and exports Button. Forge records Button as an import of the original widget, so a story using that export is associated with the original component instead of the current binding.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: mutable destructured bindings treated as immutable imports
- confidence: sure

## Inferred controls lose a prop literally named `__proto__` in the generated module
- where: packages/forge/src/vite/propControls.ts:50 (storyExports)
- scenario: A CSF component accepts a boolean prop named `__proto__`. The reader creates an own argTypes entry, but the generated JavaScript evaluates the serialized key as an object-literal prototype setter, leaving no own entry for the control. The same emission loses a nested object-shape field with that name.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/propControls.ts
- size: line
- cause: JSON data evaluated as JavaScript object literal
- confidence: sure

## Changing an initially unsupported prop type can leave its controls stale
- where: packages/forge/src/vite/propTypes.ts:154 (propTable)
- scenario: Enable controls with `api: false`. A component imports its only prop declaration from `props.ts` using `import type`, and the prop initially takes a callback. Change that prop to a boolean. Forge had registered no watch dependency from the story to the declaration, so the open story keeps its old transform and gains no checkbox.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/vite/propControls.ts
- size: function
- cause: watch dependencies gated on generating controls
- confidence: sure

## An imported string-union alias can change without refreshing the select
- where: packages/forge/src/vite/propTypes.ts:157 (propTable)
- scenario: With API output disabled, declare `tone: Tone` in the component's props and import `Tone` as a type from another file. Change that file's union from `'quiet' | 'loud'` to `'quiet' | 'bold'`. Forge registers the property's declaration file but leaves out the alias file, so the open story still offers Loud.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts
- size: function
- cause: dependencies include property declarations but omit type aliases
- confidence: sure

## Project declaration files can be missing from the TypeScript program
- where: packages/forge/src/vite/propTypes.ts:65 (createPropReader)
- scenario: A project includes `src/globals.d.ts` in its tsconfig and declares a global `type Tone = 'quiet' | 'loud'` there. A component uses Tone without importing it, as permitted by that project. Forge discards the configured root file list and starts with story files alone, so the global type is unresolved and the Tone select disappears.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts
- size: function
- cause: TypeScript roots omit project ambient declarations
- confidence: sure

## Fixed-length tuple controls can write invalid prop values
- where: packages/forge/src/vite/propTypes.ts:229 (shapeOf)
- scenario: A CSF story passes `bounds: [0, 100]` to a component expecting `readonly [number, number]`. Forge emits an array shape and the resulting list editor can remove a bound or add a third one. The component receives an array that violates its tuple contract.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: tuple arity discarded when converted to array shape
- confidence: sure

## Boolean literals become editable as either boolean value
- where: packages/forge/src/vite/propTypes.ts:215 (shapeOf)
- scenario: A story supplies a prop typed as `{ enabled: true; color: string }` with `enabled: true`. The nested enabled field becomes a boolean toggle and can send false to the component, although its type permits only true. The same happens for a top-level `enabled: true` prop through `controlFor` at line 174.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/propTypes.ts, packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: boolean literal constraints erased in nested shapes
- confidence: sure

## A failed importer reload can suppress an otherwise required dependency refresh
- where: packages/forge/src/vite/plugin.ts:153 (reindex)
- scenario: Add a new story after the workshop has loaded its dependency graph. Forge sends the index update and the importers module reload then rejects. The rejection bypasses the watcher callback that calls redeps, so the client has the new index but retains the previous dependency graph until another qualifying edit.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: dependency refresh coupled to success of importer reload
- confidence: sure

## A factory stored in an object literal can return a story that Forge omits
- where: packages/forge/src/vite/nativeExports.ts:177 (mayBeStory)
- scenario: Define `const examples = { make: () => story({}) }; export const Basic = examples.make();`. Forge rejects the call because its receiver is a literal object, even though the method returns a branded story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts
- size: function
- cause: member calls classified by receiver instead of callee
- confidence: sure

## A type assertion on a default export breaks tracing to its original binding
- where: packages/forge/src/vite/moduleInfo.ts:109 (moduleInfo)
- scenario: A helper imports Forge's `meta` and writes `export default meta as typeof meta`. A story file imports that default and calls it to create its meta. The tracer reaches a synthetic default binding in the helper instead of Forge's meta binding, so the index misses native-meta detection.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: line
- cause: default-export alias detection ignores type wrappers
- confidence: sure

## An unloaded story's external helper can change without reindexing it
- where: packages/forge/src/vite/plugin.ts:76 (watchSources)
- scenario: A story under the Vite root imports its meta wrapper from a sibling workspace package outside the root. The workshop indexes it before anyone opens the story, then the sibling helper changes what it exports. Forge adds the story paths and external story glob bases to the watcher but never adds the helper files the index tracer read. With no transformed module watching the helper yet, its edit does not reach the index.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts, packages/forge/src/vite/storyIndex.ts
- size: function
- cause: index trace dependencies omitted from explicit watch registration
- confidence: likely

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
<!-- done: 14 findings, files read: 9 -->
