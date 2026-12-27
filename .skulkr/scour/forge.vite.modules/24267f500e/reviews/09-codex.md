## Namespace member tracing stops at a const alias of the namespace
- where: packages/forge/src/vite/moduleInfo.ts:190 (moduleInfo)
- scenario: A barrel writes `import * as Forge from '@weasel-js/forge'; const api = Forge; export const { story } = api;`. The pick looks up `api` directly in the imports map, so the wrapper exported by the barrel loses its link to Forge's story declaration. A consuming native story file using that wrapper should resolve the same declaration as with `const { story } = Forge`.
- evidence: read
- severity: medium
- size: function
- cause: namespace picks bypass const alias resolution
- confidence: sure

## Compound component tracing retains a member after its value is replaced
- where: packages/forge/src/vite/moduleInfo.ts:219 (assignedMembers)
- scenario: A component module initializes `Root.Panel = OldPanel` and then assigns `Root.Panel = React.memo(NewPanel)` with compatible component props. The second assignment is discarded because its value is a call. The graph continues identifying `Root.Panel` as `OldPanel` even after module initialization, where it should resolve the replacement or leave its identity unknown.
- evidence: read
- severity: medium
- size: function
- cause: later writes with untraceable values do not invalidate earlier writes
- confidence: sure

## Object.create drops native stories that inherit the story brand
- where: packages/forge/src/vite/nativeExports.ts:155 (objectCallSources)
- scenario: A native module exports `export const Derived = Object.create(story(spec))`. Its prototype supplies the native brand and spec fields, so the loader's ordinary property lookup accepts it. The static index rejects the export as a global Object method call, and Derived never appears.
- evidence: read
- severity: medium
- size: function
- cause: classifier omits prototype delegation
- confidence: sure

## Copying an imported meta over a story leaves a phantom story in the index
- where: packages/forge/src/vite/nativeExports.ts:168 (copyMayBeStory)
- scenario: A helper exports `defaults = meta({ title: 'Buttons' })`. A native story file imports `defaults`, declares its own default meta and exports `Copied = { ...story(spec), ...defaults }`. The later spread copies the helper's enumerable meta brand. Foreign value classification answers false for the imported meta, so the static walk treats it like a plain object and lists Copied even though the loader rejects it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/nativeExports.ts, packages/forge/src/vite/foreignStories.ts
- size: design
- cause: foreign classification loses the distinction between meta and unbranded values
- confidence: sure

## A story directory on another Windows drive is omitted from the watcher
- where: packages/forge/src/vite/plugin.ts:73 (isOutside)
- scenario: Vite runs from `C:/work/shop` and Forge's story glob points at `D:/shared/stories/**/*.stories.ts`. The Windows relative-path operation returns an absolute `D:/...` path, which the parent-segment regex rejects. Forge omits that outside directory from its explicit watch, so adding a story there does not refresh the index.
- evidence: read
- severity: low
- size: line
- cause: outside-root test only handles relative parent paths
- confidence: sure

## The component graph goes stale when an unopened external component changes
- where: packages/forge/src/vite/plugin.ts:141 (forge)
- scenario: A CSF story's meta points at a component imported from a sibling directory outside the Vite root. The workshop loads deps.js before that story has been opened, so the graph reads the component directly off disk and Vite has yet to load it. The index's onRead hook watches wrapper and story tracing inputs, while the component graph's own read paths never reach the watcher. Changing the external component's imports leaves the Uses graph stale until another watched event rebuilds it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts, packages/forge/src/vite/componentGraph.ts, packages/forge/src/vite/depsFeed.ts
- size: design
- cause: graph filesystem reads do not register watch dependencies
- confidence: likely

## An optional tuple element is rendered as a mandatory list entry
- where: packages/forge/src/vite/propTypes.ts:267 (shapeOf)
- scenario: A CSF component takes `padding: [top: number, bottom?: number]` and its story supplies `padding: [8]`. The two type arguments both become number shapes after nullish stripping, so Forge emits an array length of two. The list control enforces a minimum and maximum of two even though the prop supports a single entry. A tuple with a numeric rest element likewise gets a fixed length based on its number of type arguments.
- evidence: read
- severity: medium
- size: function
- cause: tuple arity inferred from type argument count alone
- confidence: sure

## Editing a type-only scalar alias can leave generated controls stale
- where: packages/forge/src/vite/propTypes.ts:160 (propTable)
- scenario: A CSF component declares `label: Label` using a type-only import of `export type Label = string` from a separate file. The checker reduces that alias to its intrinsic string type, so recordTypeOf has no alias declaration to watch, and text controls skip the written-type walk. With API disabled, editing the alias to `number` leaves the generated text control in place until a separate edit invalidates the story.
- evidence: read
- severity: medium
- size: function
- cause: dependencies are collected from resolved types that erase scalar alias identity
- confidence: sure

## Later writes to an Object.assign target are invisible through its exported result
- where: packages/forge/src/vite/moduleInfo.ts:113 (moduleInfo)
- scenario: A component file writes `export const Tabs = Object.assign(Root, { Tab }); Root.Panel = Body;`. The graph records Tab under both names, then records Panel only under Root. A story whose meta names `Tabs.Panel` loses its link to Body even though Tabs and Root refer to the same object and `Tabs.Panel` is available at runtime.
- evidence: read
- severity: medium
- size: function
- cause: Object.assign result and target have separate member maps
- confidence: sure

## A factory in a local TypeScript namespace is classified as a global method
- where: packages/forge/src/vite/nativeExports.ts:198 (methodMayCallStory)
- scenario: A native story file declares `namespace Examples { export function make() { return story(spec); } }` and exports `Demo = Examples.make()`. The runtime namespace provides the factory, but bindingsOf omits namespaces and the classifier sees Examples as global. Demo is filtered out of the index even though the loader accepts the value.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/topLevel.ts
- size: function
- cause: runtime namespaces are missing from the top-level bindings used to detect shadowing
- confidence: sure

## Calling a class's static story factory removes the export from the index
- where: packages/forge/src/vite/nativeExports.ts:198 (methodMayCallStory)
- scenario: A native file defines `class Examples { static make() { return story(spec); } }` and exports `Demo = Examples.make()`. The static classifier handles object-literal methods but treats the class declaration as a literal with no possible story-returning methods. The runtime factory returns a branded story, so the index should retain Demo.
- evidence: read
- severity: medium
- size: function
- cause: class static methods are rejected without inspecting their return values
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

<!-- done: 11 findings, files read: 9 -->
