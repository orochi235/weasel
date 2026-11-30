## A fence whose info string carries more than a bare lowercase language renders uncolored
- where: apps/site/Prose.tsx:15 (fenceLanguage)
- scenario: a README fence opened with ```` ```TS ```` or ```` ```tsx title="App.tsx" ```` (or `{.ts}`-style attributes) reaches `fenceLanguage` as the raw marked `token.lang` (`scripts/lib/markdownBlocks.ts:32` passes the whole info string, untrimmed of attributes and in its original case) → `hasOwnKey(COLORED, 'tsx title="App.tsx"')` is false, so the block renders as a plain `<pre>`. marked's own renderer takes only the first word (`/^\S*/`); the site should do the same and lowercase it.
- evidence: read
- severity: low
- fix: apps/site/Prose.tsx, scripts/lib/markdownBlocks.ts
- size: line
- cause: raw info string used as language key
- confidence: likely

## The resize corner is a keyboard `button` that Enter/Space do nothing on, and its reset is mouse-only
- where: apps/site/DemoFrame.tsx:126 (ResizeHandle onKeyDown / a11y)
- scenario: a keyboard user tabs to the corner (`role="button"`, `tabIndex=0`, label "…Double-click to reset.") and presses Enter or Space → nothing; `onKeyDown` handles only arrows, so a stage resized by keyboard can't be put back without a pointer. Enter/Space (or another key) should run the same `apply(null)` as the double-click.
- evidence: read
- severity: low
- size: line
- cause: reset bound to dblclick only
- confidence: sure

## Shell's comment describes a back-compat path for hooks that no longer exist
- where: apps/site/Shell.tsx:12 (Shell)
- scenario: the comment says the top-level `<ActionsProvider>` exists so `useSelectAll` / `useEscape` "etc." register with it rather than attaching document keydown listeners, "back-compat path lives in each hook"; neither hook exists anywhere under `packages/` (grep for `export function useSelectAll|useEscape` finds nothing), and the site palette mounts its own `ActionsProvider` (`CommandPalette/SitePalette.tsx:21`). A reader keeping or removing this provider plans against a mechanism that is gone.
- evidence: read
- severity: low
- size: line
- cause: stale comment after hooks removed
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
