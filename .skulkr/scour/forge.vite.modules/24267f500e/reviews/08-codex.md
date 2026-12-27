## Exported compound components lose member provenance through namespace aliases
- where: packages/forge/src/vite/moduleInfo.ts:190 (moduleInfo)
- scenario: `import * as Parts from './parts'; const source = Parts; const { Panel } = source; export { Panel };` leaves Panel as a local declaration in the dependency graph. The same pick directly from Parts resolves to the exported component in ./parts.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.test.ts
- size: function
- cause: namespace pick lookup bypasses const aliases
- confidence: sure

## A member assignment associates members with the value being assigned
- where: packages/forge/src/vite/moduleInfo.ts:117 (moduleInfo)
- scenario: `const Panel = (Tabs.Panel = Body);` correctly records Tabs.Panel as Body but also records a fictitious Panel.Panel. Since the initializer evaluates to Body, the dependency graph should treat Panel as the assigned value without giving it the target's member.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/moduleInfo.test.ts
- size: function
- cause: property assignment handled like a target-returning Object.assign call
- confidence: sure

## Casting Object.assign drops a valid native story from the index
- where: packages/forge/src/vite/nativeExports.ts:155 (objectCallSources)
- scenario: Exporting `(Object.assign as typeof Object.assign)({}, story({ name: 'Example', render }))` returns the branded copy at runtime. The scanner unwraps the callee for method classification but examines the raw cast node for copy detection, then rejects the call as a global's method.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent callee unwrapping
- confidence: sure

## A later inline member replacement leaves the previous component in the dependency graph
- where: packages/forge/src/vite/moduleInfo.ts:218 (assignedMembers)
- scenario: A package builds its compound component with `Object.assign(Root, { Panel: Original }, { Panel: () => <Replacement /> })`. The runtime uses the second Panel, while the graph resolves Root.Panel to Original because the second property's value is omitted. A later direct assignment of an inline function has the same problem.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts, packages/forge/src/vite/moduleInfo.test.ts
- size: design
- cause: unresolvable writes never invalidate previously recorded members
- confidence: sure

## Member writes through an Object.assign result do not reach the original object
- where: packages/forge/src/vite/moduleInfo.ts:202 (canonicalMembers)
- scenario: `const Tabs = Object.assign(Root, { List }); Tabs.Panel = Body; export { Root };` adds Panel to Root at runtime. A local story that renders Root.Panel cannot trace it to Body because only Tabs receives the later member record. The initial assign's member records are copied into separate maps for the same object.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.test.ts
- size: function
- cause: target identity lost after Object.assign
- confidence: sure

## A new sibling outside the Vite root can change an import without refreshing the story index
- where: packages/forge/src/vite/plugin.ts:143 (onRead)
- scenario: A story inside the Vite root imports a story helper outside it through an alias that resolves an extensionless path to `helper/index.ts`. Adding `helper.ts` beside the directory should make that import resolve to the new helper. Forge watches only the resolved file outside the root, so the sibling addition supplies no add event to the re-resolution logic in storyIndex.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: outside-root watches cover resolved files but miss competing resolution candidates
- confidence: likely

## A first TypeDoc write can be missed before the polling baseline
- where: packages/forge/src/vite/propControls.ts:100 (reloadOnTypedoc)
- scenario: Start Forge without TypeDoc JSON, serve a story's live API table, then finish the TypeDoc build before watchFile completes its first stat. The existing JSON is taken as the baseline, and the open story stays on the live API until another write or reload. The serving test explicitly rewrites the JSON to bypass this timing window.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/propControls.serve.test.ts
- size: function
- cause: poll baseline is later than the serving path's initial observation
- confidence: sure

## Generated story exports resolve JSON through the story's own bindings
- where: packages/forge/src/vite/propControls.ts:33 (jsonValue)
- scenario: A story module importing a dataset as `JSON` or declaring `const JSON = { value: 'Example' }` gets generated exports that call that binding's `parse`. The otherwise valid module throws on import when Forge adds its control or API metadata.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propControls.test.ts
- size: function
- cause: generated expression captures a user binding
- confidence: sure

## Optional and rest tuple elements become mandatory fixed slots
- where: packages/forge/src/vite/propTypes.ts:273 (shapeOf)
- scenario: A component prop typed as `[x: number, y?: number]` accepts `[12]`. The prop reader erases undefined from y and emits a list fixed at two items. A prop typed as `[first: number, ...rest: number[]]` similarly gets a fixed count of two even though it accepts any number of trailing items.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.test.ts
- size: function
- cause: tuple length inferred from type arguments without element flags
- confidence: sure

## Primitive type aliases imported only as types can change without updating controls
- where: packages/forge/src/vite/propTypes.ts:189 (recordTypeOf)
- scenario: `Props.ts` imports `Amount` from `Amount.ts` with import type and declares `amount: Amount`, where `Amount` is an alias of number. TypeScript resolves the prop to the intrinsic number type with no alias symbol. Forge watches Props.ts but misses Amount.ts, so changing only the alias to string does not replace the open story's number control with a text control.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/propTypes.test.ts
- size: function
- cause: watch dependencies derived from resolved symbols after primitive alias erasure
- confidence: sure

## A copied meta brand fails to cancel an earlier story brand in the index
- where: packages/forge/src/vite/nativeExports.ts:168 (copyMayBeStory)
- scenario: `const defaults = { ...meta({ title: 'Example' }) }; export const Example = { ...story({ render }), ...defaults };` copies the enumerable meta brand over the story's brand. The runtime loader rejects Example, but the index lists it because the later spread is classified as an object without a story and the earlier spread is then allowed through.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexStory.test.ts
- size: design
- cause: copy classification loses the distinction between a meta brand and no brand
- confidence: sure

## Updating a factory method can leave its stories out of the index
- where: packages/forge/src/vite/nativeExports.ts:193 (methodMayCallStory)
- scenario: `const factories = { make: (): StorySpec | null => null }; factories.make = () => story({ render }); export const Example = factories.make();` returns a story the runtime loader accepts. The index omits it because the method lookup concludes from the literal's original arrow function that the call cannot return a story.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/topLevel.ts, packages/forge/src/vite/indexStory.test.ts
- size: design
- cause: property lookup treats a const object binding as an immutable object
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

<!-- done: 12 findings, files read: 9 -->
