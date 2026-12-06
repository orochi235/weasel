## Filter chip counts ignore the other active filter, so they misstate what filtering to a chip leaves
- where: apps/site/ReleaseHistory.tsx:20 (countsIn), apps/site/ReleaseFilter.tsx:30
- scenario: on Releases, press the `fix` tag chip, then look at the `core` package chip. It still shows every entry naming core across all tags (say 400), but pressing it leaves only core's fixes (say 30). `countsIn`'s doc says the counts exist "so a chip can say how much filtering to it would leave"; they're computed once from the unfiltered releases, so under any filter on the other axis they say something else. Counts should be computed against the filter on the other axis (package counts under `filter.tags`, tag counts under `filter.packages`).
- evidence: read
- severity: low
- fix: apps/site/ReleaseHistory.tsx
- size: function
- cause: counts memoized on `releases` only, never on the filter
- confidence: sure

## A deep link scrolls to its release before the lead release above it loads, and Safari leaves the target pushed down
- where: apps/site/ReleaseSection.tsx:93 (ReleaseSection scroll effect)
- scenario: open `?v=<an older version>#__releases` on a first visit. The newest release is the lead: it opens itself and, with 100 entries or fewer, fetches them. The target calls `scrollIntoView` in the same commit, while the lead is still showing "Loading…". When the lead's entries arrive, the content above the target grows by their height. Chrome and Firefox scroll anchoring compensates; WebKit has no `overflow-anchor`, so in Safari the linked release ends up below the fold. The scroll should wait until the sections above it have settled, or the lead shouldn't fetch while a deep link is being followed.
- evidence: read (WebKit's lack of scroll anchoring is from memory, not tested here)
- severity: low
- fix: apps/site/ReleaseSection.tsx, apps/site/ReleaseHistory.tsx
- size: function
- cause: one-shot scroll before async content above it renders
- confidence: likely

## The resize handle has no keyboard reset, though its label offers one
- where: apps/site/DemoFrame.tsx:130 (ResizeHandle onKeyDown)
- scenario: a keyboard user focuses the corner handle (the only one in tab order) and resizes it with the arrows. The label says "Double-click to reset", but `onKeyDown` handles only arrows, so no key restores the size; only a pointer double-click calls `apply(null)`. Escape, Home or Enter should reset it.
- evidence: read
- severity: low
- size: line
- cause: reset bound to dblclick only
- confidence: sure

## The corner handle takes modified arrow keys, so Alt+Left/Right don't go back or forward while it has focus
- where: apps/site/DemoFrame.tsx:130 (ResizeHandle onKeyDown)
- scenario: with the corner handle focused, press Alt+Left (Back on Windows and Linux) or Cmd+Left. `ARROWS[e.key]` matches regardless of modifiers, then `preventDefault()` blocks the browser shortcut and resizes the stage. Arrows with Alt, Ctrl or Meta held should pass through.
- evidence: read
- severity: low
- size: line
- cause: no modifier check before preventDefault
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
