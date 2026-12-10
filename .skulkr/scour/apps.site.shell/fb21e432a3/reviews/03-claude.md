# Findings: apps.site_1

## The site hardcodes the `Unreleased` label instead of reading the changelogs plugin's constant
- where: apps/site/ReleaseSection.tsx:18 (UNRELEASED)
- scenario: `scripts/release/changelogs.ts:19` exports `UNRELEASED = 'Unreleased'`, and the site keeps its own copy of that string. If the plugin's label changes, the pending release stops getting `is-unreleased` styling and its "merged, not yet published" date line, and no type or test notices. The same question is answered in two places.
- evidence: read
- severity: low
- fix: apps/site/ReleaseSection.tsx, apps/shared/releases.ts (or wherever both sides can import one constant)
- size: line
- cause: duplicated constant
- confidence: sure

## The "📦 Packages" sidebar link is not marked active on a package's own page
- where: apps/site/SiteNav.tsx:67 (ownsPage)
- scenario: open `#pkg/core` (a package page). `ownsPage('pkg', 'pkg/core')` is false, so the top "📦 Packages" link loses `active`, and only the `core` heading lower down is highlighted. The "🏷️ Releases" link does own its sub-page (older releases), so the two page families get different answers to the same question.
- evidence: read (`PACKAGES_ID = 'pkg'`, `PREFIX = 'pkg/'` in apps/shared/packageRoutes.ts)
- severity: low
- fix: apps/site/SiteNav.tsx
- size: line
- cause: ownsPage only covers the releases pages
- confidence: sure

## The Features table leaves out the actions a preset's tools bind, though its own text says a canvas registers them
- where: apps/site/Features/Features.tsx:76 (Features, `actions={preset.actions ?? []}`)
- scenario: the page claims to show "What each feature preset turns on" and says a canvas registers "the actions its tools bind". The Actions column lists only `preset.actions`. A preset whose tools bind an action that is not in `preset.actions` (editing's `KIT_STANDARD_ACTIONS` gathers these separately as "tool actions") shows the tool, but never the action it registers or that action's shortcut.
- evidence: read (packages/editing/src/namedPresets.ts:93 separates "its tool actions" from preset actions); did not list which preset is affected
- severity: low
- fix: apps/site/Features/Features.tsx
- size: function
- cause: column reads preset.actions only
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

<!-- done: 3 findings, files read: 25 -->
