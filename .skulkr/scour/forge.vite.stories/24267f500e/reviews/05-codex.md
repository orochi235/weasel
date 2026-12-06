## An older watcher event can overwrite a newer wrapper resolution
- where: packages/forge/src/vite/storyIndex.ts:105 (settle)
- scenario: Save a story using a project helper, then save it again with a different helper while the first import resolution is pending. If the second resolution finishes first, the first can still replace it because the file remains in the same map. The first pass then indexes the newest source with the old helper bindings and overwrites the dependency set used for subsequent edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous results have no per-file generation check
- confidence: sure

## A changed importable set can be suppressed when the visible index is unchanged
- where: packages/forge/src/vite/storyIndex.ts:132 (update)
- scenario: Add or remove a story file whose entries all lose to existing entries with the same IDs. The importable file set changes, but the deduplicated index stays identical and update returns null. The serving plugin skips invalidation and reload of the importer module in this case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: update equality checks only the deduplicated index
- confidence: sure

## A missing config does not reset the dropped-origin warning
- where: packages/forge/src/vite/shellTitle.ts:91 (readShellFields)
- scenario: Serve a config with an invalid allowOrigins entry, remove the config and request a page, then restore the original config. The restored invalid entry is omitted silently because the missing-file read bypassed warnNew, leaving its prior warning active even though the last read had no dropped entries.
- evidence: read
- severity: low
- fix:
- size: line
- cause: early return skips warning state update
- confidence: sure

## An uninitialized var redeclaration erases the initializer from static reads
- where: packages/forge/src/vite/topLevel.ts:24 (bindingsOf)
- scenario: A JavaScript shell config uses `var title = 'Workshop'; var title; export default { title };`. Evaluating the module yields Workshop, but the second declaration replaces the string initializer in the bindings map and Forge serves the fallback title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a no-op redeclaration overwrites an initialized binding
- confidence: sure

## Assignment tracking hides outer writes in switch discriminants
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: A config declares `let title = 'Before'; switch (title = 'After') { case 'After': let title; } export default { title };`. The discriminant writes the outer binding before the switch creates its case scope. The scan treats the write as shadowed and serves Before as if the binding were fixed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the switch's case scope is applied to its discriminant
- confidence: sure

## Assignment tracking hides outer writes in parameter defaults
- where: packages/forge/src/vite/topLevel.ts:68 (scopeNames)
- scenario: A config declares `let title = 'Before'; function init(x = (title = 'After')) { var title; } init(); export default { title };`. The default argument writes the outer title because the body's var is in a separate environment. The scan hides the write and treats Before as fixed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: body-local bindings are applied to parameter initializers
- confidence: sure

## The title check tells users to rename too few exports in a three-way collision
- where: packages/forge/src/vite/titleReport.ts:64 (titleReport)
- scenario: Three Button story files all export Primary under the same title. The check detects the collision but reports that the ID is declared twice and tells the user to rename one export. Renaming one leaves the other two colliding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: collision guidance assumes exactly two declarations
- confidence: sure

## Namespace-qualified prop types never get a definition
- where: packages/forge/src/vite/typeDefs.ts:53 (referencedNames)
- scenario: A component uses `import * as model from './model'` and declares a prop as `model.Selection`, where Selection is a project interface. The collector keeps only model, resolves it to the module symbol, and finds no interface declaration. The live API loses the Selection definition and its source dependency.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: qualified references are reduced to their namespace head
- confidence: sure

## Callback-local type parameters can display an unrelated type definition
- where: packages/forge/src/vite/typeDefs.ts:56 (referencedNames)
- scenario: A props file declares `type T = string` and a prop `map: <T>(value: T) => T`. The API definition collector sees the callback's T references and resolves them in the prop's outer scope, producing a definition for the unrelated file-level T.
- evidence: read
- severity: low
- fix:
- size: function
- cause: type-text traversal ignores local type bindings
- confidence: sure

## TypeDoc loses props when Pick or Omit revisits the same base
- where: packages/forge/src/vite/typedoc/index.ts:153 (collect)
- scenario: A component takes `Pick<Props, 'label'> & Pick<Props, 'disabled'>`. The first Pick marks Props seen while collecting into its own temporary map. The second skips Props entirely, so the live disabled row never receives TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the recursion guard is shared across independent filtered branches
- confidence: sure

## Indexed access props are read from the containing type
- where: packages/forge/src/vite/typedoc/index.ts:137 (collect)
- scenario: A component takes `Variants['primary']` where Variants contains a primary property whose type documents label. The reader collects primary as a prop and never looks at its value type. The live label row receives none of its TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indexed access traversal discards the index
- confidence: sure

## Inline ref handles lose their TypeDoc member metadata
- where: packages/forge/src/vite/typedoc/index.ts:193 (handleOf)
- scenario: A component declares `ref?: React.Ref<{ focus(): void }>` with a documented or overloaded focus method. The ref argument is a reflection, which handleOf rejects, so the live focus row receives none of its TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only references are accepted as terminal handle types
- confidence: sure

## Overloaded callable handle properties lose their extra signatures
- where: packages/forge/src/vite/typedoc/index.ts:225 (memberDocs)
- scenario: A ref handle declares `open: { (id: number): void; (name: string): void }`. The live API treats open as callable and prints its first signature. TypeDoc stores the overloads on the property's reflected type, but memberDocs reads signatures only from method entries. The string overload is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: signature extraction ignores callable property types
- confidence: sure

## Class props substituted through a generic base lose TypeDoc metadata
- where: packages/forge/src/vite/typedoc/index.ts:120 (propsTypeOf)
- scenario: An exported `Base<P> extends React.Component<P>` has a subclass `Panel extends Base<PanelProps>`. The reader follows Base but discards PanelProps. It reaches the unsubstituted P at React.Component and collects no metadata for Panel's actual props.
- evidence: read
- severity: low
- fix:
- size: design
- cause: base traversal does not substitute generic arguments
- confidence: sure

## Pick and Omit apply the full base when their keys use keyof
- where: packages/forge/src/vite/typedoc/index.ts:155 (collect)
- scenario: A component takes `Pick<Base, keyof Visible> & { label: number }`. Visible contains only disabled, while Base also has a documented string label. The key reader cannot resolve keyof, so Pick contributes the entire Base and the first-wins merge gives the live numeric label the unrelated string label's docs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved key sets are treated as unrestricted for both utilities
- confidence: sure

## Mapped props keep metadata under the original keys after remapping
- where: packages/forge/src/vite/typedoc/index.ts:139 (collect)
- scenario: A component uses a mapped type to rename Base.label to dataLabel, then intersects it with its own numeric label prop. The collector walks straight into the mapped value and reads Base's original keys. TypeDoc metadata for the old string label can overwrite the live numeric label's docs, while dataLabel gets none.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mapped type traversal ignores the key mapping
- confidence: sure

## Inline import types omit project definitions from the API
- where: packages/forge/src/vite/typeDefs.ts:57 (referencedNames)
- scenario: A prop is written `selection: import('./model').Selection` and Selection is a project interface. Its type is an ImportTypeNode, which the collector never resolves. The API omits the Selection definition and does not record the model file as a dependency of that definition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reference collection has no import-type handling
- confidence: sure

## Files read

packages/forge/src/vite/servePages.ts
packages/forge/src/vite/shellTitle.ts
packages/forge/src/vite/storyGlob.ts
packages/forge/src/vite/storyIndex.ts
packages/forge/src/vite/storybookShims.ts
packages/forge/src/vite/titleReport.ts
packages/forge/src/vite/topLevel.ts
packages/forge/src/vite/trace.ts
packages/forge/src/vite/typeDefs.ts
packages/forge/src/vite/typedoc/index.ts

<!-- done: 17 findings, files read: 10 -->
