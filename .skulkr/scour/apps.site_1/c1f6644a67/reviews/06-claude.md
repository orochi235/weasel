# Findings: apps.site_1

## A `?v=` deep link is silently dropped when the URL's own filter hides that release, yet stays in the URL
- where: apps/site/ReleaseHistory.tsx:131 (ReleaseHistory: `version` / `linked`), apps/site/ReleaseHistory.tsx:203 (`target={release.version === linked}`)
- scenario: open `?v=2.3.0#__releases`, then click a package chip whose entries 2.3.0 lacks. `writeParams` keeps `v=2.3.0` beside the new `pkg=` for as long as the page is shown, so a reload or a shared copy of that URL opens `?pkg=…&v=2.3.0`. `readVersion` accepts 2.3.0, but `shown` filters it out, so no section gets `target`. The link opens and scrolls to nothing, and `v` stays in the URL with no effect. It should do one of two things: let the linked release through the filter (or clear the filter), or drop `v` once the filter hides it.
- evidence: read
- severity: low
- fix: apps/site/ReleaseHistory.tsx
- size: function
- cause: version kept independent of filter
- confidence: sure

## A fence language is matched case-sensitively, so a ```` ```TS ```` or ```` ```TypeScript ```` fence renders uncolored
- where: apps/site/Prose.tsx:15 (fenceLanguage)
- scenario: a README fence written ```` ```TypeScript ```` or ```` ```JSON ```` gets `block.language` exactly as written (`MarkdownBlock.language` is a raw string). `hasOwnKey(COLORED, 'TypeScript')` is false and so is the alias lookup, so the block renders as a plain `<pre>`. Fence info strings are case-insensitive in practice, and GitHub colors these.
- evidence: read
- severity: low
- fix: apps/site/Prose.tsx
- size: line
- cause: no case folding of fence info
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
