## An older wrapper resolution can overwrite a newer story edit
- where: packages/forge/src/vite/storyIndex.ts:105 (settle)
- scenario: A story changes its imported metadata helper twice while a Vite resolver is pending. The first edit resolves slowly and the second settles first. When the first finishes, its wrapper map replaces the second's, and the latest file is indexed against the first edit's imports. A story can disappear until another edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous results checked for file presence only
- confidence: sure

## Capture origins in local array spreads are dropped
- where: packages/forge/src/vite/shellTitle.ts:72 (shellAllowOrigins)
- scenario: A shell config declares `const fonts = ['https://fonts.gstatic.com']` and sets `capture.allowOrigins: [...fonts, 'https://example.com']`. The dev server permits the second origin and warns about the spread, even though the first origin is also a statically readable string in the configured array.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spread entries rejected before resolving their local arrays
- confidence: sure

## Adding a colliding story can leave its importer absent after the collision is resolved
- where: packages/forge/src/vite/storyIndex.ts:132 (update)
- scenario: With the workshop open, add a second file whose only story collides with the existing primary file. The second file adds an importer but the deduplicated index stays identical, so no importer update is sent. Rename the primary story's export to resolve the collision. The second story now appears in the index, but the file set is unchanged by that edit, so the client can still lack its importer.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: importer updates gated on deduplicated index changes
- confidence: sure

## Removing the shell config leaves dropped-origin warnings suppressed
- where: packages/forge/src/vite/shellTitle.ts:92 (readShellFields)
- scenario: Serve a config with an invalid capture origin, delete the config and request a page, then restore it with the same invalid entry. The warning is skipped even though the intervening read had no dropped entries.
- evidence: read
- severity: low
- fix:
- size: line
- cause: read failure bypasses warning-state update
- confidence: sure

## A variable redeclaration without an initializer erases its known initializer
- where: packages/forge/src/vite/topLevel.ts:24 (bindingsOf)
- scenario: A JavaScript config defines `var title = 'Workshop'; var title; export default { title };`. The second declaration leaves the runtime value intact but replaces its initializer in the binding map, so Forge misses the document title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uninitialized var redeclaration overwrites binding
- confidence: sure

## Body-local var declarations hide outer writes in parameter defaults
- where: packages/forge/src/vite/topLevel.ts:68 (scopeNames)
- scenario: A config sets `let title = 'Before'; function setTitle(value = (title = 'After')) { var title; } setTitle(); export default { title };`. A parameter default runs outside the body's var scope, so the outer title changes. The scanner hides the write and serves the stale initializer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one shadowing scope used for defaults and function body
- confidence: sure

## Case-local declarations hide writes in the switch discriminant
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: A config sets `let title = 'Before'; switch (title = 'After') { default: let title; } export default { title };`. The discriminant assigns the outer binding before the case scope exists. The scanner treats that assignment as shadowed and serves the stale title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switch scope applied to discriminant
- confidence: sure

## A method's parameter hides writes in its computed key
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: A config sets `let title = 'Before'; const methods = { [(title = 'After')](title) {} }; export default { title };`. Creating the object evaluates the key outside the method scope, changing the outer title. The scanner applies the parameter's shadowing to the key and serves the stale title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: method scope applied to computed name
- confidence: sure

## A star barrel can return a binding for an ambiguous export
- where: packages/forge/src/vite/trace.ts:67 (declaring)
- scenario: Barrel A star-exports two local modules that declare distinct `meta` values. Barrel B star-exports A and Forge. B's `meta` is ambiguous in ESM. The tracer collapses A's ambiguity to a missing result, then accepts Forge's binding and indexes stories that import it from B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous exports represented as missing exports
- confidence: sure

## Namespace-qualified project types get no hover definition
- where: packages/forge/src/vite/typeDefs.ts:53 (referencedNames)
- scenario: A prop is typed `Models.Options` after `import * as Models from './models'`, where Options is a project interface. Forge collects only Models, then looks for an interface, alias or enum declaration on the module symbol. The definition of Options is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: qualified references reduced to namespace head
- confidence: sure

## A generic parameter can show an unrelated same-named type definition
- where: packages/forge/src/vite/typeDefs.ts:43 (addTypeDefs)
- scenario: An API includes a prop typed `<Item>(value: Item) => void` and has an imported project interface named Item in scope. Forge collects the generic's references from the printed type and resolves them in the prop declaration's outer scope, so hovering Item can show the unrelated interface.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reference collection ignores scopes within printed types
- confidence: sure

## Repeated picks from one interface lose documentation after the first pick
- where: packages/forge/src/vite/typedoc/index.ts:153 (collect)
- scenario: A component declares props `Pick<Options, 'size'> & Pick<Options, 'color'>`. The first Pick marks Options visited while collecting its private candidate map. The second Pick sees Options as visited and collects nothing, so color loses TypeDoc enrichment despite being a live prop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visited references shared across separate filtered collections
- confidence: sure

## Omitted refs can contribute docs to the replacement ref
- where: packages/forge/src/vite/typedoc/index.ts:153 (collect)
- scenario: A wrapper's props intersect `Omit<ForwardedProps, 'ref'>` with `RefAttributes<NewHandle>`, where ForwardedProps includes `RefAttributes<OldHandle>`. The Omit traversal adds OldHandle directly to the shared handle list before applying the key filter. A member shared by both handles can acquire the old handle's docs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ref handle collection bypasses utility key filtering
- confidence: sure

## Inline object ref handles lose their TypeDoc member docs
- where: packages/forge/src/vite/typedoc/index.ts:193 (handleOf)
- scenario: A component uses `forwardRef<{ focus(): void }, Props>` and documents focus on the inline type. The handle reaches handleOf as a reflection type and is discarded, leaving focus without its TypeDoc enrichment.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handle extraction only accepts reference types
- confidence: sure

## Indexed-access props are read from the container instead of the selected type
- where: packages/forge/src/vite/typedoc/index.ts:137 (collect)
- scenario: A component takes `Variants['compact']`, where Variants has a compact property typed as an object with a documented size prop. Forge collects documentation for compact itself and other Variants keys, leaving size without its TypeDoc enrichment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indexed access ignores the index type
- confidence: sure

## The title check understates collisions among three or more declarations
- where: packages/forge/src/vite/titleReport.ts:64 (titleReport)
- scenario: Three files share one title and each exports Primary. The report says the ID is declared twice and instructs the author to rename one export. Applying that instruction leaves two declarations and the check still fails.
- evidence: read
- severity: low
- fix:
- size: line
- cause: collision guidance assumes pairs
- confidence: sure

## A generic base class loses props documentation supplied by its subclass
- where: packages/forge/src/vite/typedoc/index.ts:120 (propsTypeOf)
- scenario: An exported class extends a project base as `Base<WidgetProps>`, and Base extends React's `Component<P>`. The class walk returns the base's unbound P without carrying WidgetProps through, so the concrete props get no TypeDoc enrichment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: type arguments discarded while following class inheritance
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
