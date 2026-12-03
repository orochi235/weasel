## A loaded variant handed a new loader under the same name keeps the old loader's tables and never runs the new one
- where: packages/icons/src/variants.ts:44 (createVariants → provide)
- scenario: `<IconRegistryProvider variants={{ all: loadA }}>` loads `all` (state `loaded`, A's tables registered). The prop changes to `{ all: loadB }` (a different module under the same name, e.g. after HMR or a switched variant set). `provide` sets `loaders['all'] = loadB`, but since the state is `loaded` (not `failed`) it stays `loaded`, `load('all')` returns early, and A's tables stay registered while B's never load. The prop doc says "A new value replaces the last". Expected: either the old tables are released and the name goes `idle`, or the doc says that a loaded name ignores a new loader.
- evidence: read
- severity: low
- fix: packages/icons/src/variants.ts, packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: replaced loader only reopens a failed state
- confidence: likely

## markLayers' cut layer is not a filled silhouette for a mark part with an explicit `fill="none"`
- where: packages/icons/src/mark.ts:46 (markLayers)
- scenario: a mark glyph (third-party table, or a future `ui:mark*`) draws an outline with `<circle ... fill="none"/>`. The cut group sets `fill="currentColor"`, but the attribute on the element wins, so the cut is only the stroked ring. The subject then shows through the mark's interior instead of being cleared, unlike the same circle written without `fill` (as `ui:markSearch` does). The silhouette rewrite handles `stroke="none"` and `fill-rule="evenodd"` but not `fill="none"`. No shipped mark hits this today.
- evidence: read
- severity: low
- size: line
- cause: silhouette rewrite misses fill="none"
- confidence: likely

## `add` accepts glyph names and namespaces that contain `:` or whitespace, which registers keys no ref can reach
- where: packages/icons/src/registry.ts:80 (createIconRegistry → add)
- scenario: a hand-written table `{ namespace: 'app', owner: 'app', icons: { 'a:b': g, 'my icon': g } }` validates and registers the keys `app:a:b` and `app:my icon`. `toIconRef`/`splitIconRef` reject both (the regex in names.ts is `[^:\s]+`), and `toIconSpec` reads them as none, so a schema naming either one can never resolve, and nothing reports why. Expected: `add` refuses the table with a TypeError, as it does for a malformed glyph.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts, packages/icons/src/names.ts
- size: line
- cause: table key validation skips name shape
- confidence: sure

## entries() reports `overridden: true` for an override that has no table glyph under it
- where: packages/icons/src/registry.ts:124 (createIconRegistry → entries)
- scenario: `r.override(ref('app:x'), g)` with no table registering `app:x` produces an entry with `overridden: true`. `IconEntry.overridden` is documented as "Registered with `override`, over a table's glyph", and here there is no table glyph. Expected: true only when a table registrant sits in `shadowed`, or the doc changed to "registered with override".
- evidence: read
- severity: low
- size: line
- cause: checks rank, not a shadowed table
- confidence: likely

## Files read
packages/icons/src/icons.gen.ts
packages/icons/src/icons.table.ts
packages/icons/src/index.ts
packages/icons/src/mark.ts
packages/icons/src/names.ts
packages/icons/src/pbt.fixture.ts
packages/icons/src/react.ts
packages/icons/src/react/IconRegistryProvider.tsx
packages/icons/src/react/useIconGlyph.ts
packages/icons/src/react/useIconVariant.ts
packages/icons/src/registry.ts
packages/icons/src/shapes.ts
packages/icons/src/spec.ts
packages/icons/src/table.ts
packages/icons/src/variants.ts

<!-- done: 4 findings, files read: 15 -->
