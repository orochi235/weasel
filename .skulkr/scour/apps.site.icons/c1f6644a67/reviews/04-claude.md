## Nine published packages have no badge in the site's icon set
- where: apps/site/icons/packages.mjs:36 (PACKAGES)
- scenario: The file promises "One badge per published package", and `releaseIcons.ts` says the same. But `export`, `lottie`, `paint-kinds`, `prefs-editor`, `prefs-schema`, `scale`, `text-tools`, `tiles` and `ui-canvas` are all non-private packages under `packages/`, and none has an entry here or in `PACKAGE_ICONS`. A changelog entry for any of them gets `packageIcon(name) === undefined`, so its chip in the Releases filter shows no badge while every other package's chip has one.
- evidence: read (Glob of packages/*/package.json; none of the nine is `"private": true`; compared against PACKAGES and apps/site/releaseIcons.ts)
- severity: medium
- fix: apps/site/icons/packages.mjs, apps/site/icons.gen.ts, apps/site/icons.table.json, apps/site/releaseIcons.ts
- size: function
- cause: icon list not kept in step with the package list
- confidence: sure

## isoDay prints "NaN-NaN-NaN" for a timestamp it cannot parse
- where: apps/site/isoDay.ts:3 (isoDay)
- scenario: `DateCell` in WhatsNew.tsx only checks that the string is not empty, then calls `isoDay(iso)`. A malformed `created`/`lastModified` gives an Invalid Date, and the cell renders `NaN-NaN-NaN` with `dateTime` set to the bad string. The sort side already treats NaN as having no value (`rowSort`'s `unplaced`), so the two paths answer an unparseable date differently: the sort leaves it unplaced, while the cell prints garbage instead of the "—" placeholder.
- evidence: read
- severity: low
- fix: apps/site/WhatsNew.tsx
- size: line
- cause: no Invalid Date guard
- confidence: sure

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
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 14 -->
