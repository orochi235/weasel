# Findings: apps.site_1

## The "Packages" page link is never marked active on a package's own page, though "Releases" owns its sub-page
- where: apps/site/SiteNav.tsx:67 (ownsPage)
- scenario: open `#pkg/geom` (or any `packageRoute(...)`). The top-level "📦 Packages" link (id `pkg`) gets no `active` class, because `ownsPage` only widens ownership for the two release pages (`isReleasesPage`). On `#__older_releases`, by contrast, the "🏷️ Releases" link stays active. So the sidebar answers "which top link owns this page" two ways: a page under Releases lights its parent link, and a page under Packages does not. It should light "Packages" for any id `parsePackageRoute` accepts, the same way it does for Releases.
- evidence: read (SiteNav.tsx `ownsPage`; apps/shared/packageRoutes.ts `PACKAGES_ID = 'pkg'`, `PREFIX = 'pkg/'`)
- severity: low
- fix: apps/site/SiteNav.tsx
- size: line
- cause: parent-page ownership special-cased for releases only
- confidence: likely

## Files read
apps/site/App.tsx
apps/site/CommandPalette/SitePalette.tsx
apps/site/DemoDevtools.module.css
apps/site/DemoDevtools.tsx
apps/site/DemoFrame.tsx
apps/site/DevtoolsSplit.browser.module.css
apps/site/DevtoolsSplit.tsx
apps/site/Features/Features.module.css
apps/site/Features/Features.tsx
apps/site/OlderReleases.tsx
apps/site/PageBoundary.tsx
apps/site/Prose.module.css
apps/site/Prose.tsx
apps/site/ReleaseChipIcon.tsx
apps/site/ReleaseEntry.tsx
apps/site/ReleaseFilter.tsx
apps/site/ReleaseHistory.tsx
apps/site/ReleaseSection.tsx
apps/site/Releases.css
apps/site/Releases.tsx
apps/site/Shell.tsx
apps/site/SiteNav.tsx
apps/site/SiteThemeProvider.tsx
apps/site/SourceView.tsx
apps/site/WeaselDemos.tsx

<!-- done: 1 findings, files read: 25 -->
