## Crossing to the other release page drops filter packages that page doesn't list, and the URL loses them for good
- where: apps/site/ReleaseHistory.tsx:44 (readFilter), with the write-back at :144 (writeParams effect)
- scenario: on Releases, filter to a package that only appears since the current major (e.g. `?pkg=core,kernel3d`), then click "Releases before N.0 →". `openReleasesPage` is documented as "keeping the filter", but the Older page's `readFilter(known)` drops `kernel3d` because no older release names it. The mount effect then `replaceState`s `?pkg=core`. Clicking "← Releases since N.0" brings back only `core`, and a filter that named only such a package comes back empty. The same happens the other way for a package that was retired before the current major. What should happen: a package the page doesn't list is ignored for matching but stays in the URL, or the filter is kept across the round trip.
- evidence: read
- severity: medium
- fix: apps/site/ReleaseHistory.tsx
- size: function
- cause: validating against this page's packages rewrites the shared URL state
- confidence: sure

## Switching source tabs briefly renders the previous tab's text under the new tab's language
- where: apps/site/WeaselDemos.tsx:154 (useSourceText) / :187 (DemoView source)
- scenario: a demo with a `.tsx` tab and a `.css` tab; click the CSS tab. In the render where `activeTab` changes, `text` still holds the TSX source, because `setText(null)` runs only in the passive effect afterward. The new `TabPanel` (keyed by the new path) mounts `SourceView` with the TSX code and `language: 'css'`, and highlights it until the effect clears it and the fetch lands. What should happen: show the loading state until the new tab's text arrives, e.g. key the text by tab or reset it during render when `tab` changes.
- evidence: read
- severity: low
- fix: apps/site/WeaselDemos.tsx
- size: function
- cause: text reset deferred to an effect instead of tied to the tab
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

<!-- done: 2 findings, files read: 25 -->
