## Aliasing a namespace breaks tracing through a member picked from it
- where: packages/forge/src/vite/moduleInfo.ts:190 (moduleInfo)
- scenario: A story uses `import * as UI from './ui'; const Parts = UI; const { Button } = Parts;` and passes `Button` as its meta component. The synthetic import pass checks only the spelling `Parts` in imports, so component lookup stops at the story-local `Button` and cannot attribute the component to its source. Picking from `UI` directly resolves the same component.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: namespace lookup skips const alias resolution
- confidence: sure

## A member overwrite with an inline component leaves the old binding in the graph
- where: packages/forge/src/vite/moduleInfo.ts:219 (assignedMembers)
- scenario: A component module builds `Tabs` with `Object.assign(Root, { Panel: OldPanel })` and later assigns a type-compatible inline function to `Tabs.Panel`. A story on `Tabs.Panel` still resolves to `OldPanel` through the member map. An overwrite whose value has no traceable name should at least discard the previous attribution.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/bindings.ts
- size: design
- cause: unknown writes never invalidate recorded member bindings
- confidence: sure

## Exporting a target branded by a separate Object.assign drops the story from the index
- where: packages/forge/src/vite/nativeExports.ts:224 (mayBeStory)
- scenario: In a native story file, `export const Basic = { render: () => null }; Object.assign(Basic, story(Basic));` creates a branded export the runtime recognizes. The index follows only the initializer for Basic, sees an unbranded literal, and omits it.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/vite/foreignStories.ts
- size: design
- cause: identifier classification ignores top-level mutations
- confidence: sure

## Object.setPrototypeOf can make a valid story that the index omits
- where: packages/forge/src/vite/nativeExports.ts:155 (objectCallSources)
- scenario: A native file exports `Object.setPrototypeOf({}, story({ render: () => null }))`. The loader reads the inherited brand and render fields. The index looks only at argument zero and drops the export because that literal has no brand. The same mismatch occurs with `Object.create(story({ render: () => null }))`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: classifier overlooks inherited brands
- confidence: sure

## Type-only wrappers around Object.freeze hide a story from the index
- where: packages/forge/src/vite/nativeExports.ts:156 (objectCallSources)
- scenario: A native file exports `(Object.freeze as typeof Object.freeze)(story({ render: () => null }))`. The cast erases and the runtime recognizes the frozen story. The pass-through check uses the raw cast node and misses the call. The later method check sees the unwrapped global method and rejects it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pass-through detection uses the unnormalized callee
- confidence: sure

## Later writes to the Object.assign target are invisible through its result binding
- where: packages/forge/src/vite/moduleInfo.ts:117 (moduleInfo)
- scenario: A component module declares `const Tabs = Object.assign(Root, { Panel: OldPanel }); Tabs.Panel = NewPanel;` and exports `Root`. A story on `Root.Panel` is attributed to OldPanel. Root and Tabs are the same object, but their separately recorded member maps diverge on the second write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Object.assign result duplicates member records instead of sharing owner identity
- confidence: sure

## A factory supplied by an imported spread can be mistaken for a non-story method
- where: packages/forge/src/vite/nativeExports.ts:194 (methodMayCallStory)
- scenario: Import `overrides` from a helper that exports `{ make: () => story({ render: () => null }) }`. In the native story file, `const factories = { make: (): unknown => null, ...overrides }; export const Basic = factories.make();` exports a valid story. The static property lookup skips the unresolved spread and returns the earlier method, so the index rejects Basic. The unresolved overwrite should leave the classification open.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/ast.ts
- size: function
- cause: property lookup treats an unknown spread as an absent property
- confidence: sure

## Outside-root paths on a different Windows drive are skipped by the watcher
- where: packages/forge/src/vite/plugin.ts:73 (isOutside)
- scenario: A workshop rooted on C: imports a story helper via a Vite alias targeting D:. The index reads the D: file, but Windows relative path calculation returns an absolute D: path, so the outside-root check returns false and onRead skips registering it. Changes to that helper can leave the index stale.
- evidence: read
- severity: low
- fix:
- size: line
- cause: outside-root check assumes every relative calculation yields a relative path
- confidence: sure

## Optional homogeneous tuple slots become mandatory in the control
- where: packages/forge/src/vite/propTypes.ts:267 (shapeOf)
- scenario: A component has a bounds prop typed `[min: number, max?: number]` and a story starts with `[10]`. Both element shapes are number after stripping undefined, and the generated control constrains the list to exactly two entries. The editor cannot represent the valid one-entry length as an editable length.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: tuple arity inferred from type argument count
- confidence: sure

## A shared discriminated prop gets options drawn from incompatible variants
- where: packages/forge/src/vite/propTypes.ts:166 (propTable)
- scenario: A component takes `{ kind: 'text'; format: 'plain' | 'markdown' } | { kind: 'image'; format: 'png' | 'svg' }`. A story with kind text gets a format control that offers png and svg. For a prop present in every member, propsOf supplies just the merged symbol, so the agreement check compares it with itself and accepts the combined type.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/componentProps.ts
- size: function
- cause: agreement compares a merged property with itself
- confidence: sure

## Reloading tsconfig leaves old TypeScript documents pinned
- where: packages/forge/src/vite/propTypes.ts:102 (createPropReader)
- scenario: Open a story, edit tsconfig, then reopen or reload the story, repeating with new compiler settings or a different project file set. Each refresh clears the service map without disposing the services. The still-live shared document registry retains the old services' document acquisitions, including files or option buckets no current service uses. Refresh should release the superseded services' acquisitions.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: language services are dropped without disposal
- confidence: likely

## Editing an imported alias that resolves to a boolean literal may not refresh controls
- where: packages/forge/src/vite/propTypes.ts:189 (recordTypeOf)
- scenario: With API reading disabled, a component declares `enabled: Enabled` and imports `Enabled` as a type from a file declaring `export type Enabled = true`. The resolved literal has no alias or own symbol and gets no control. Only the component file is recorded. Changing the alias to boolean should add a toggle, but the alias file is absent from the watched type sources and the type-only import is absent from Vite's runtime graph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency tracking uses only symbols surviving type normalization
- confidence: likely

## Spreading a copy of meta over a story leaves a phantom index entry
- where: packages/forge/src/vite/nativeExports.ts:168 (copyMayBeStory)
- scenario: In a native file, `const info = { ...meta({ title: 'Examples' }) }; export const Basic = { ...story({ render: () => null }), ...info };` copies the meta brand over the story brand, so the loader rejects Basic. The classifier treats info as a source that contributes no story, then finds the earlier story and indexes Basic. Spreading a direct meta call in the same place is correctly rejected.
- evidence: read
- severity: low
- fix:
- size: design
- cause: boolean classification loses a nested copy's brand overwrite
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

<!-- done: 13 findings, files read: 9 -->
