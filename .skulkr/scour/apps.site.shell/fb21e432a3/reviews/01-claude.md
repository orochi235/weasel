## A tag filter carried over from the other release page is applied with no chip to turn it off
- where: apps/site/ReleaseHistory.tsx:126 (useReleaseFilter)
- scenario: On Releases, press a tag chip for a tag that no entry on the Older Releases page carries, then follow "Releases before N.0". `useReleaseFilter` scopes `filter.packages` to the packages this page lists (`known`), but passes `wanted.tags` through unscoped. `countsIn` only lists tags that appear on this page, so `ReleaseFilter` draws no chip for that tag. The page then shows "No changes match that filter." and "0 changes · tagged X", and the only way out is "All", which also clears the reader's package choice. The same situation for a package is handled: the package stays in the URL and is left out of the applied filter. A tag should get the same treatment (scoped to the tags present on this page, kept whole in the URL), or the chip should still be drawn while it is pressed.
- evidence: read
- severity: low
- fix: apps/site/ReleaseHistory.tsx
- size: function
- cause: packages scoped to the page, tags not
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
