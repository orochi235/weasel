## Release-filter badge set misses eleven published packages, so their chips render with no badge
- where: apps/site/icons/packages.mjs:37 (PACKAGES)
- scenario: a changeset naming `export`, `lottie`, `paint-kinds`, `prefs-editor`, `prefs-schema`, `scale`, `text-tools`, `tiles` or `ui-canvas` (all under `packages/`, none `private`) shows up in the Releases filter. `PACKAGES` has no glyph for them and `apps/site/releaseIcons.ts` `PACKAGE_ICONS` has no entry, so its chip has no badge while every neighbor has one. The file's header says "One badge per published package". `editing` and `measure` borrow other namespaces' glyphs, but these have none at all.
- evidence: read (Glob of packages/*/package.json against the PACKAGES keys and PACKAGE_ICONS)
- severity: low
- fix: apps/site/icons/packages.mjs, apps/site/releaseIcons.ts, apps/site/icons.gen.ts (regenerated)
- size: function
- cause: badge set not kept in step with the package list
- confidence: sure

## `?backend=` accepts a hand-copied backend list that drifts from `CanvasBackend`
- where: apps/site/canvasBackend.ts:3 (BACKENDS)
- scenario: a backend added to `RendererBackend` (`packages/renderer/src/rendererTypes.ts:87`) is not in `BACKENDS`. Then `?backend=<new>` quietly falls back to `'webgl2'` and the site never paints with it. Nothing type-checks that the array covers the union.
- evidence: read
- severity: low
- fix: apps/site/canvasBackend.ts (derive from, or check exhaustively against, the union, e.g. `satisfies Record<CanvasBackend, true>`)
- size: line
- cause: duplicated enumeration of a union
- confidence: likely

## Files read
apps/site/WhatsNew.module.css
apps/site/WhatsNew.tsx
apps/site/canvas-kit-demo.css
apps/site/canvasBackend.ts
apps/site/colorMode.ts
apps/site/icons.gen.ts
apps/site/icons.table.ts
apps/site/icons/frame.mjs
apps/site/icons/index.mjs
apps/site/icons/kinds.mjs
apps/site/icons/packages.mjs
apps/site/icons/planet.mjs
apps/site/isPlainClick.ts
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 15 -->
