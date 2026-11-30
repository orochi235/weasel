## The sidebar marks no page active on the "Releases before N.0" page
- where: apps/site/SiteNav.tsx:7 (PAGES / NavLink)
- scenario: open the Releases page and follow "Releases before N.0 →" (activeId becomes OLDER_RELEASES_ID). `PAGES` has no entry for OLDER_RELEASES_ID and NavLink tests `id === activeId`, so no sidebar link carries `active`: the reader is shown as on no page at all. The "🏷️ Releases" link should stay active on either release history page (`isReleasesPage` in routes.ts already answers the question).
- evidence: read
- severity: low
- fix: apps/site/SiteNav.tsx
- size: line
- cause: active test is id equality, older page has no nav entry
- confidence: sure

## A release closed while its entries load fetches them again when reopened
- where: apps/site/ReleaseSection.tsx:31 (useEntries)
- scenario: open a release, close it before `release.load()` settles. Cleanup sets `live = false`; the load then fills the `loaded` WeakMap but never calls `setEntries`. On reopen the effect sees `entries === null` and calls `release.load()` a second time, showing "Loading…" for a list already in `loaded`. The effect should take `loaded.get(release)` before fetching.
- evidence: read
- severity: low
- size: line
- cause: effect checks state, not the cache the first load filled
- confidence: sure

## A `?v=` deep link to a release the URL's own filter hides is never honored, yet kept in the URL
- where: apps/site/ReleaseHistory.tsx:125 (ReleaseHistory, `linked` / `version`)
- scenario: a URL `?pkg=geom&v=X#__releases` where release X has no geom entry. X is not in `shown`, so no section opens or scrolls. The mount effect then clears `linked`, so clearing the filter mounts X with `target` false: the link is lost, while `version` keeps writing `v=X` into the URL for as long as the page is shown. Either the linked release should count as shown, or the filter should give way to the link.
- evidence: read
- severity: low
- size: function
- cause: link consumed on first commit regardless of whether its section mounted
- confidence: sure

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

<!-- done: 3 findings, files read: 25 -->
