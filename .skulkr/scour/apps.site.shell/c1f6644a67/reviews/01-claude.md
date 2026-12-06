## Fence languages are matched raw, so `TS`, `TypeScript` or `ts title=x` fences render uncolored
- where: apps/site/Prose.tsx:15 (fenceLanguage)
- scenario: the build passes marked's `token.lang` through as-is (scripts/lib/markdownBlocks.ts:32), which is the whole info string, case kept. A README fence opened with ```` ```TypeScript ```` or ```` ```ts title="x" ```` misses `COLORED` and `FENCE_ALIASES` and shows as a plain `<pre>`. It should be colored as `typescript`/`ts`. Fix: lowercase the string and keep only its first word before the lookup.
- evidence: read
- severity: low
- fix: apps/site/Prose.tsx
- size: line
- cause: info string not normalized
- confidence: likely

## The keyboard-reachable resize handle has no keyboard reset, though its label offers one
- where: apps/site/DemoFrame.tsx:131 (ResizeHandle onKeyDown)
- scenario: the corner is "the one keyboard stop", and its aria-label reads "…use the arrow keys. Double-click to reset." A keyboard user who has arrowed a stage to another size cannot put it back: `onKeyDown` handles only arrows, and reset is wired only to `onDoubleClick`. Expected: a key (Escape, Home or Enter) that calls `apply(null)`, and a label that names it.
- evidence: read
- severity: low
- size: line
- cause: reset bound to a pointer event only
- confidence: sure

## The 120 px stage floor is defined in two places
- where: apps/site/DemoFrame.tsx:26 (MIN_STAGE)
- scenario: `floorOf` clamps drags at `MIN_STAGE = 120`. The stylesheet clamps the rendered size separately with a literal `min(var(--demo-stage-w), 120px)` (apps/site/canvas-kit-demo.css:243–244). If either value changes alone, the drag floor and the rendered floor disagree: the stage either stops shrinking early, or the delta keeps shrinking past what is drawn, which leaves a dead zone the drag must undo before the stage grows again.
- evidence: read
- severity: low
- fix: apps/site/DemoFrame.tsx, apps/site/canvas-kit-demo.css
- size: line
- cause: one constant duplicated across TS and CSS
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
