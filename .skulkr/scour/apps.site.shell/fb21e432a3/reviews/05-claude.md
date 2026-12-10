# Findings: apps.site_1

No defects I would defend to a fixer. Traced and cleared:

- Release page params across navigation (`open`, `goFront`, `openReleasesPage`, the unmount cleanup in `ReleaseHistory`), `releasesRouteFor` against `readVersion`.
- `ReleaseSection` hold/ask/lead state, `useEntries` close-before-resolve and failure paths.
- `DemoFrame` resize floor, cancel/unmount restore, keyboard reset.
- `DemoDevtools` transport teardown (the panel client sends `bye`, which closes the hook connection).
- `Features` doc claims (`presets.pick` in `@weasel-js/editing/presets`, `namedFeatures` in `@weasel-js/editing`): both exist.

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

<!-- done: 0 findings, files read: 25 -->
