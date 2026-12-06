## Adding a file with a duplicate story ID leaves its importer list stale
- where: packages/forge/src/vite/storyIndex.ts:132 (update)
- scenario: Add a second file whose only story collides with an existing ID and sorts after the winner. The file joins the nonempty entry map, but the deduplicated index stays identical, so the update returns null and the plugin skips reloading the file importers. Removing that losing file has the same problem in reverse. The importer list should follow the nonempty file map independently.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: index equality suppresses independent importer changes
- confidence: sure

## An older wrapper lookup can overwrite a newer story resolution
- where: packages/forge/src/vite/storyIndex.ts:105 (settle)
- scenario: Two overlapping updates trace a story as its helper switches from exporting Forge's meta to exporting a different helper. If the newer lookup settles first, the older lookup can still commit its earlier answer and re-index the current source against obsolete wrapper data. The latest update should take precedence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous commits are guarded by presence only
- confidence: sure

## A bare var redeclaration hides an initializer that still supplies the exported value
- where: packages/forge/src/vite/topLevel.ts:24 (bindingsOf)
- scenario: A JavaScript config uses `var config = { title: 'Workshop' }; var config; export default config;`. The second declaration replaces the readable object with a valueless declarator, so the initial HTML title falls back even though the exported object is still the first declaration's value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uninitialized redeclaration overwrites the binding
- confidence: sure

## Method-local scope hides top-level assignments in computed method keys
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: In `let title = 'Old'; const x = { [(title = 'New')](title) {} }; export default { title };`, the computed key assigns the top-level variable before the method is ever called. The walker applies the method parameter's scope to the key, keeps the initializer as a fixed binding and serves Old.
- evidence: read
- severity: low
- fix:
- size: function
- cause: method parameter scope applied to computed keys
- confidence: sure

## Function-body var declarations hide outer assignments in default parameters
- where: packages/forge/src/vite/topLevel.ts:68 (scopeNames)
- scenario: In `let title = 'Old'; function set(value = (title = 'New')) { var title; } set(); export default { title };`, the default parameter assigns the outer title because the body variable is out of scope there. The walker treats it as shadowed and serves Old.
- evidence: read
- severity: low
- fix:
- size: function
- cause: function-body scope applied to parameter initializers
- confidence: sure

## Capture drops reusable arrays of literal allowed origins
- where: packages/forge/src/vite/shellTitle.ts:72 (shellAllowOrigins)
- scenario: Set allowOrigins to [...fonts, 'https://fonts.googleapis.com'] with a top-level const fonts = ['https://fonts.gstatic.com']. The font stylesheet can load during capture, but its font files are blocked because Forge discards the statically readable spread.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spread elements are unconditionally dropped
- confidence: sure

## A nested ambiguous star export can resolve to a different binding
- where: packages/forge/src/vite/trace.ts:68 (declaring)
- scenario: A barrel star-exports two modules that each declare their own meta. An outer barrel star-exports that barrel and another barrel exporting Forge's meta. The nested ambiguity is ignored, so Forge identifies its helper and indexes calls that the module loader rejects as ambiguous.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous and missing exports share one result
- confidence: sure

## The title check tells authors to rename one export even when three stories collide
- where: packages/forge/src/vite/titleReport.ts:64 (titleReport)
- scenario: Three files declare the same story ID. The check says it was declared twice and asks for one rename, which leaves two stories sharing the ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: all collision groups are described as pairs
- confidence: sure

## Namespace-qualified prop types lose their definition tooltips
- where: packages/forge/src/vite/typeDefs.ts:53 (referencedNames)
- scenario: A prop is declared as models.Options after importing the local models module as a namespace. Forge looks up the namespace symbol and finds no interface declaration, so the API row has no tooltip for Options. A named import of the same interface produces the tooltip.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/TypeText.tsx
- size: design
- cause: qualified references are reduced to the namespace head
- confidence: sure

## TypeDoc comments are skipped when a source filename is already absolute
- where: packages/forge/src/vite/typedoc/index.ts:79 (suffixOf)
- scenario: TypeDoc JSON records /repo/src/Button.tsx and Forge looks up the same file. The comparison prepends another slash and finds no match, so the component loses its TypeDoc descriptions and reference link.
- evidence: read
- severity: low
- fix:
- size: line
- cause: suffix matching prepends a separator to absolute paths
- confidence: sure

## Pick and Omit can consume a TypeDoc declaration before another branch uses it
- where: packages/forge/src/vite/typedoc/index.ts:153 (collect)
- scenario: A component's props are Pick<Options, 'label'> & Pick<Options, 'size'>. The first Pick marks Options seen while collecting into its temporary map. The second Pick gets no members, so the live size row receives none of its TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursion guard is shared across independent filtered branches
- confidence: sure

## Inline ref handles lose TypeDoc member documentation
- where: packages/forge/src/vite/typedoc/index.ts:193 (handleOf)
- scenario: A component uses forwardRef<{ focus(): void }, Props> with a documented inline focus member. The handle is a reflection, so handleOf drops it before collect can read its methods. The live focus row receives no TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline reflection handles are rejected
- confidence: sure

## Class components lose TypeDoc prop metadata through a generic local base
- where: packages/forge/src/vite/typedoc/index.ts:121 (propsTypeOf)
- scenario: A documented Button extends Base<ButtonProps>, and the documented Base<P> extends React.Component<P>. Following Base drops the ButtonProps instantiation and returns a reference to P, leaving live prop rows without TypeDoc metadata.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic base arguments are lost during inheritance traversal
- confidence: sure

## A brace glob spanning the Vite root misses new stories in sibling directories
- where: packages/forge/src/vite/storyGlob.ts:24 (globBase)
- scenario: Configure stories with {src,../shared}/**/*.stories.tsx. Existing sibling stories are indexed and explicitly watched, but globBase returns '.', so the plugin never watches the sibling directory for additions. A newly created sibling story stays out of the index until restart.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: a single literal prefix loses outside-root alternatives
- confidence: likely

## A switch case binding hides a top-level assignment in the switch expression
- where: packages/forge/src/vite/topLevel.ts:114 (assignedNames)
- scenario: With let title = 'Old', run switch (title = 'New') { default: let title; } and export { title } as part of the config object. The switch expression updates the outer title before case scope starts, but the walker applies that scope to the expression, so the served title stays Old.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case scope applied to the switch discriminant
- confidence: sure

## Indexed-access props are looked up on the container instead of the selected type
- where: packages/forge/src/vite/typedoc/index.ts:137 (collect)
- scenario: A component accepts Variants['primary'], and the primary member of Variants has type PrimaryProps. The TypeDoc overlay collects the variants themselves as props, so rows such as label from PrimaryProps lose their TypeDoc metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indexed access ignores the index type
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

<!-- done: 16 findings, files read: 10 -->
