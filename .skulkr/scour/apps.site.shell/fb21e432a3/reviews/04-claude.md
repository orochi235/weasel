## A URL tag the page's releases never carry is applied but has no chip to clear it, unlike packages
- where: apps/site/ReleaseHistory.tsx:126 (useReleaseFilter)
- scenario: On Releases, press the `perf` tag chip (or any tag only post-2.0 entries carry), then follow "Releases before 2.0 →". `openReleasesPage` keeps `?tag=perf`; on the Older page `filter.tags` is `['perf']` while `countsIn` lists only tags present in that page's releases, so no `perf` chip is drawn. The page says "No changes match that filter." with no pressed tag chip to unpress; only All recovers. Packages are narrowed to the ones this page lists (`known`), so the "part of the filter this page can apply" rule is answered for packages but not for tags. Tags absent from this page should be kept in `wanted` but dropped from `filter`, the same as packages.
- evidence: read
- severity: medium
- fix: apps/site/ReleaseHistory.tsx
- size: function
- cause: tag filter not narrowed to the tags the page lists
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
