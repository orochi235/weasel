## A component picked from a namespace alias loses its imported identity
- where: packages/forge/src/vite/moduleInfo.ts:190 (moduleInfo)
- scenario: A story file uses `import * as UI from './ui'; const Parts = UI; const Button = Parts.Button` and identifies Button as its component. The pick looks up Parts directly in imports, so the graph treats Button as local and drops it as an external component. Picking directly from UI links to the component correctly. A named import of an `export * as UI` barrel also loses the link because its import record does not carry the namespace marker.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: design
- cause: namespace picks require a direct namespace import
- confidence: sure

## A member assignment gives the assigned value a fictitious member
- where: packages/forge/src/vite/moduleInfo.ts:119 (moduleInfo)
- scenario: With `const Panel = (Tabs.Panel = Body)`, where Body is a compound component with its own Panel, a story referencing Panel.Panel resolves to Body itself. The initializer returns Body and only mutates Tabs, but the index records a synthetic Panel member on the result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assignment result treated as the target object
- confidence: sure

## Overwriting a compound component member with an inline component leaves the old link
- where: packages/forge/src/vite/moduleInfo.ts:231 (assignedMembers)
- scenario: `const Tabs = Object.assign(Root, { Panel: OldPanel }, { Panel: () => null })` renders the inline component at Tabs.Panel. Forge keeps the first source's OldPanel link because the second source's non-identifier value is skipped.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: design
- cause: untraceable writes do not invalidate earlier member bindings
- confidence: sure

## A factory that puts a story on an object's prototype is dropped from the native index
- where: packages/forge/src/vite/nativeExports.ts:161 (objectCallSources)
- scenario: A native story exports `Object.setPrototypeOf({}, story({ render }))` to inherit the story and its render function. Runtime checks the brand through ordinary property access and accepts it. The index only tests the first argument, decides the export is a plain object, and omits it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prototype replacement modeled as preserving the original brand
- confidence: sure

## The native index loses stories branded by a separate Object.assign statement
- where: packages/forge/src/vite/nativeExports.ts:249 (mayBeStory)
- scenario: A native story exports `const Preview = { render }` and then calls `Object.assign(Preview, story({ render }))` to preserve Preview's identity. The runtime sees the copied story brand, but the index looks at Preview's unbranded initializer and omits the export.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts
- size: design
- cause: only initializer expressions are considered for the brand
- confidence: sure

## A tuple with optional or rest elements gets a fixed-length control
- where: packages/forge/src/vite/propTypes.ts:267 (shapeOf)
- scenario: A component prop typed `[number, number?]` is passed `[10]`, or a prop typed `[number, ...number[]]` is passed `[10, 20, 30]`. The reader makes both controls require exactly two entries, preventing the user from editing the valid range of lengths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: counting tuple type arguments without checking element flags
- confidence: sure

## Generated prop tables can call a story module's local JSON binding
- where: packages/forge/src/vite/propControls.ts:33 (jsonValue)
- scenario: A CSF story imports a component named JSON and names it as its component. The appended table evaluates JSON.parse against that component and throws at module load, preventing the story from opening.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: generated decoder references a shadowable identifier
- confidence: sure

## Workspaces on a second Windows drive miss Forge's outside-root watches
- where: packages/forge/src/vite/plugin.ts:73 (isOutside)
- scenario: A Windows project on C: resolves a story's metadata helper through a Vite alias pointing to a workspace on D:. Path relative returns an absolute D: path, which the outside check rejects. Forge skips installing the watcher for the traced helper, so editing it does not trigger the story index's file-change handler.
- evidence: read
- severity: low
- fix:
- size: line
- cause: outside-root detection only checks parent-relative paths
- confidence: sure

## Shared props with different types across union branches still get a single control
- where: packages/forge/src/vite/propTypes.ts:166 (propTable)
- scenario: A component accepts `{ kind: 'text'; value: 'short' | 'long' } | { kind: 'image'; value: 'small' | 'large' }`. In a story with kind text, the generated value control offers small and large. The compatibility check compares the synthesized union property to itself because propsOf returned it as the only symbol for a shared property.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentProps.ts
- size: function
- cause: shared union property loses branch declarations before compatibility checking
- confidence: sure

## Editing a type-only table used by keyof leaves the prop control stale
- where: packages/forge/src/vite/propTypes.ts:162 (propTable)
- scenario: A component imports a lookup table with `import type { sizes } from './sizes'` and declares `size: keyof typeof sizes`. Renaming a key in sizes.ts does not refresh the derived select in an open workshop. The control reader records the prop's declaration and resolved literal types, which have no symbol for the lookup table. Its written-order pass stops at keyof, and the type-only import supplies no Vite runtime edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolved literal types discard the declaration dependencies of keyof
- confidence: sure

## An Object.assign result misses members added to its target through another name
- where: packages/forge/src/vite/moduleInfo.ts:117 (moduleInfo)
- scenario: A compound component is declared as `export const Tabs = Object.assign(Root, { Panel }); Root.Extra = Extra;` in the story file, with Extra imported. A story referencing Tabs.Extra loses its component link, while Root.Extra links to Extra. Both accesses return the same component at runtime.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the Object.assign result gets a copy of known members instead of sharing target identity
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
