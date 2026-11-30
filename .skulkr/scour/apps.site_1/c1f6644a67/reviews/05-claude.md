# Findings: apps.site_1

## A `?v=` deep link to any release but the first is scrolled off screen once the lead release's entries load above it
- where: apps/site/ReleaseSection.tsx:93 (ReleaseSection, scroll effect) with apps/site/ReleaseSection.tsx:76-81
- scenario: open `?v=2.3.0#__releases` while a newer release (the lead, `lead && !target`) has ≤ `DEFER_OVER` (100) entries. The lead opens itself with `asked = true`, so `useEntries` starts `release.load()` (a dynamic import, so async). The target's mount effect runs `scrollIntoView({ block: 'start' })` at once, before that load resolves. When the lead's entries arrive they mount above the target (grouped lists, possibly hundreds of px), and the target is pushed down out of view. The reader lands on the middle of the lead release instead of the version linked to. It should scroll after the content above it has settled, or the lead should not load its entries while another section is the deep-link target.
- evidence: read
- severity: medium
- fix: apps/site/ReleaseSection.tsx, apps/site/ReleaseHistory.tsx
- size: function
- cause: scroll taken before async content above the target mounts
- confidence: likely

## A release closed before its entries finish loading refetches and shows "Loading…" when opened again, ignoring the cache
- where: apps/site/ReleaseSection.tsx:30-49 (useEntries)
- scenario: open a release, then close it before `release.load()` resolves. The cleanup sets `live = false`, so the result goes into `loaded` but `setEntries` is skipped. On reopening, `entries` state is still `null` (it is seeded from `loaded` only in the `useState` initializer), so the effect calls `release.load()` again and the section shows "Loading…" until it resolves. The `loaded` doc comment says a release opened a second time renders at once. The effect (or render) should read `loaded.get(release)` before fetching.
- evidence: read
- severity: low
- size: line
- cause: cache read only at mount
- confidence: sure

## Going from Releases to Older releases and back drops package filters the older page does not list
- where: apps/site/ReleaseHistory.tsx:42-48 (readFilter) and apps/site/ReleaseHistory.tsx:136-138 (writeParams effect)
- scenario: on Releases, filter to a package that only appears in 2.x releases (one added after 2.0), say `?pkg=newpkg,core`. Click the footer's "Releases before 2.0" link. `openReleasesPage` keeps the query on purpose ("keeping the filter"). But OlderReleases' `readFilter(known)` drops `newpkg` because no older release names it, and its mount effect writes `?pkg=core` back to the URL. Following that page's "← Releases since 2.0" link then opens Releases filtered to `core` only. The reader's filter has been silently narrowed. Unknown packages should be kept in the URL, or the narrowing should not be written back.
- evidence: read
- severity: low
- size: function
- cause: per-page known set prunes the shared filter
- confidence: likely

## The sidebar marks nothing active on the Older releases page
- where: apps/site/SiteNav.tsx:7-13 (PAGES) and apps/site/SiteNav.tsx:67 (NavLink)
- scenario: open `#__older_releases`, or a `?v=1.x` link that `releasesRouteFor` routes there. `PAGES` has no entry for `OLDER_RELEASES_ID`, and `NavLink` is active only when `id === activeId`, so no sidebar link is highlighted, although the page is part of Releases. The Releases link should count `isReleasesPage(activeId)` as active.
- evidence: read
- severity: low
- size: line
- cause: active test is exact id match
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

<!-- done: 4 findings, files read: 25 -->
