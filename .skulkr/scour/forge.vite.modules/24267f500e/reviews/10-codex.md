## Assigning a component to a member invents that member on the component
- where: packages/forge/src/vite/moduleInfo.ts:114 (assign)
- scenario: A story module imports `Panel` and sets `const Component = (Tabs.Panel = Panel)`. The expression returns `Panel`, but the analyzer records a new `Component.Panel` pointing to `Panel` and never records `Component` as an alias of `Panel`. A meta naming `Component` cannot resolve the imported component for the dependency graph.
- evidence: read
- severity: low
- size: function
- cause: member assignment result treated as its receiver
- confidence: sure

## Namespace member picks fail through a const alias
- where: packages/forge/src/vite/moduleInfo.ts:190 (moduleInfo)
- scenario: With `import * as UI from './ui'; const Kit = UI; const Button = Kit.Button;` and a story meta naming `Button`, the direct `UI.Button` form resolves to the imported component. Introducing `Kit` leaves the pick as a story-local binding, so the graph loses the component instead of resolving the same export.
- evidence: read
- severity: medium
- size: line
- cause: namespace lookup bypasses const alias resolution
- confidence: sure

## A story copied into an existing object disappears from the index
- where: packages/forge/src/vite/nativeExports.ts:221 (mayBeStory)
- scenario: A native story module declares `const example = {}; Object.assign(example, story({ render })); export { example };`. The runtime accepts the exported object because the assignment copied the story brand into it. The static index follows `example` back to its empty initializer and drops the export.
- evidence: read
- severity: medium
- size: design
- cause: value classification ignores top-level object mutations
- confidence: sure

## A story inherited through Object.setPrototypeOf disappears from the index
- where: packages/forge/src/vite/nativeExports.ts:162 (objectCallSources)
- scenario: A native module defines `const base = story({ render }); export const Variant = Object.setPrototypeOf({}, base);`. The loader sees the inherited story brand and render function. The index reads only the empty first argument and omits Variant.
- evidence: read
- severity: low
- size: function
- cause: prototype changes treated as identity
- confidence: sure

## A frozen meta used as a spread source leaves a phantom story
- where: packages/forge/src/vite/nativeExports.ts:168 (copyMayBeStory)
- scenario: In a native story file, `const defaults = Object.freeze(meta({ title: 'Defaults' })); export const Example = { ...story({ render }), ...defaults };` is indexed as a story. The last spread copies the meta brand, so the runtime loader excludes Example. Removing the freeze correctly excludes it from the index too.
- evidence: read
- severity: low
- size: design
- cause: copy analysis recognizes a meta brand only at a direct wrapper call
- confidence: sure

## Story and dependency paths on another Windows drive are treated as inside the Vite root
- where: packages/forge/src/vite/plugin.ts:73 (isOutside)
- scenario: With the app on C: and an imported workspace package on D:, a file the index reads on D: is outside Vite's watched root. The relative path operation returns an absolute D: path, which fails the leading-dot test. The file is never added by onRead, so edits to that external indexing dependency can leave the displayed index stale.
- evidence: read
- severity: low
- size: line
- cause: outside-root test ignores absolute relative-path results
- confidence: sure

## The first TypeDoc write can be absorbed into the watch baseline
- where: packages/forge/src/vite/propControls.ts:91 (reloadOnTypedoc)
- scenario: Start Vite with no TypeDoc JSON, serve a story with its live API, and finish a TypeDoc build before the asynchronous initial watch stat lands. That stat sees the new JSON as the baseline and there is no change callback to reload the story. The serving test works around this window by rewriting the JSON until it gets a reload. A single successful build should refresh the open API panel.
- evidence: read
- severity: low
- size: function
- cause: asynchronous watcher baseline can miss initial creation
- confidence: sure

## Generated story exports call a story-local JSON binding
- where: packages/forge/src/vite/propControls.ts:33 (jsonValue)
- scenario: A CSF story imports a component as `JSON` and names it in its meta. The appended API and control declarations call `JSON.parse` in that module's scope. A component without a parse member makes the module throw on import, even though the original story source is valid.
- evidence: read
- severity: medium
- size: function
- cause: generated code depends on an unqualified global
- confidence: sure

## Optional and rest tuple props get fixed-length list controls
- where: packages/forge/src/vite/propTypes.ts:267 (shapeOf)
- scenario: A bounds prop typed `readonly [number, number?]` can start with `[10]`, and a points prop typed `readonly [number, ...number[]]` can start with `[10, 20, 30]`. Both tuples have two numeric type arguments, so the generated shape fixes their length at two. The schema uses that length for both list bounds and cannot edit the other valid lengths.
- evidence: read
- severity: medium
- size: function
- cause: tuple type argument count used as fixed element count
- confidence: sure

## Primitive type alias edits can leave automatic controls stale
- where: packages/forge/src/vite/propTypes.ts:189 (recordTypeOf)
- scenario: Disable API generation and give a component a prop declared `value: Value` where a type-only import supplies `export type Value = number`. TypeScript resolves the prop to the primitive number, which has no symbol pointing back to that alias. The watcher gets the prop declaration file but misses the alias file. Editing the alias alone to `boolean` leaves the open story's number control stale.
- evidence: read
- severity: medium
- size: function
- cause: watcher dependencies derived only from resolved type symbols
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

<!-- done: 10 findings, files read: 9 -->
