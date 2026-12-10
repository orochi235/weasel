## The site's package badge set is missing nine published packages, so their release-filter chips show no badge
- where: apps/site/icons/packages.mjs:36 (PACKAGES)
- scenario: The file says it holds "one badge per published package". `packages/` has these packages with no `"private": true` and no glyph here: `export`, `lottie`, `paint-kinds`, `prefs-editor`, `prefs-schema`, `scale`, `text-tools`, `tiles`, `ui-canvas`. `editing` and `measure` borrow `editing:select` and `core:measure` in `apps/site/releaseIcons.ts` instead. When a changelog entry names one of the nine, `packageIcon(name)` returns `undefined` and its Releases chip has no badge, while every other package's chip has one.
- evidence: read (compared the Glob of packages/*/package.json, a grep for `"private": true` with no hits, PACKAGES here, and PACKAGE_ICONS in releaseIcons.ts)
- severity: low
- fix: apps/site/icons/packages.mjs, apps/site/releaseIcons.ts, apps/site/icons.gen.ts (regenerated)
- size: function
- cause: badge set not kept in step with the package list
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

<!-- done: 1 findings, files read: 15 -->
