# Findings: apps.site_3

## Site `renderWithIcons` drops the site's icon tables when a caller passes `icons`
- where: apps/site/testIcons.ts:12 (renderWithIcons)
- scenario: a site test calls `renderWithIcons(ui, { icons: [myTable] })` to add a table. `{ icons: SITE_ICONS, ...options }` lets the caller's `icons` replace `SITE_ICONS`, so the kit helper builds `iconsWrapper([myTable])`, and the path-tools and rig glyphs the demos draw are no longer registered. They should be kept, with the extra table added beside them (`icons: [...SITE_ICONS, ...(options.icons ?? [])]`). No caller passes `icons` today (grep), so this only bites the next test that does.
- evidence: read (packages/ui/src/testing/withIcons.tsx:29-38)
- severity: low
- size: line
- cause: spread order replaces where it should merge
- confidence: sure

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 1 findings, files read: 6 -->
