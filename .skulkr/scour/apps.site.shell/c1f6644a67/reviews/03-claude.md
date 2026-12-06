# Findings: apps.site_1

## A keyboard user can resize a demo stage but never reset it
- where: apps/site/DemoFrame.tsx:121 (ResizeHandle, onKeyDown)
- scenario: Tab to the corner handle (the one keyboard stop, `role="button"`, aria-label "…Double-click to reset."), press ArrowRight a few times → the stage grows. Nothing a keyboard can send puts it back: `onKeyDown` handles only the four arrows, and the reset is `onDoubleClick` alone. Enter/Space on a `role="button"` does nothing, and the label tells a keyboard user to double-click. The only way back is the pointer or reloading the page. Enter/Space (or Escape/Home) should call `apply(null)`, the same as a double-click.
- evidence: read
- severity: low
- fix: apps/site/DemoFrame.tsx
- size: line
- cause: reset bound to the pointer only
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

<!-- done: 1 findings, files read: 25 -->
