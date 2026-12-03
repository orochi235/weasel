# icons — blind review findings

## markLayers' cut layer gives a second `stroke-width` to a part that already has one beside `stroke="none"`
- where: packages/icons/src/mark.ts:47 (markLayers)
- scenario: a mark body part like `<path stroke-width="1" stroke="none" fill="currentColor" …/>` (the shape eight glyphs in `packages/core/src/icons.table.json` and `packages/editing/src/icons.table.json` already have) is used as `IconComposite.mark`, whose type admits any `IconRef`. The `replaceAll('stroke="none"', 'stroke-width="…"')` produces an element with two `stroke-width` attributes. Parsed as HTML/innerHTML, the first one wins, so the band shrinks to the part's own width when that attribute comes first. Parsed as XML (DOMParser, an SVG data URL, an `<img>`), a duplicate attribute is a fatal parse error and the whole cut layer fails to render. The cut should carry exactly one band-width `stroke-width`.
- evidence: read (and grep for parts with both attributes)
- severity: low
- fix: packages/icons/src/mark.ts
- size: line
- cause: string replace adds an attribute without removing the existing one
- confidence: likely

## `qualify` / `scopedIcon` treat any string containing a colon as qualified, so they mint `IconRef`s the rest of the package rejects
- where: packages/icons/src/names.ts:12 (qualify), packages/icons/src/names.ts:27 (scopedIcon)
- scenario: `qualify('shape', 'a:b:c')`, `qualify('shape', ':x')` or `qualify('shape', 'x y:z')` returns the input unchanged, and `scopedIcon` brands it as an `IconRef`. But `QUALIFIED` (used by `splitIconRef`, `toIconRef`, `toIconSpec`) rejects all three. A ref from `icon()` therefore doesn't round-trip through `toIconRef` or `splitIconRef`: the "is this qualified" decision gets two different answers. The typed `Own | QualifiedIconName` parameter keeps ordinary callers away; only a cast or a widened string reaches it.
- evidence: read
- severity: low
- fix: packages/icons/src/names.ts
- size: line
- cause: two definitions of "qualified" (`includes(':')` vs the `QUALIFIED` regex)
- confidence: sure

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

<!-- done: 2 findings, files read: 15 -->
