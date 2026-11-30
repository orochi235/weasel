## Switching source tabs renders the previous tab's text in the new tab's language for one commit
- where: apps/site/WeaselDemos.tsx:138 (useSourceText), apps/site/WeaselDemos.tsx:180 (DemoView `source`)
- scenario: on a demo with a `.tsx` tab and a `.css` companion, click the CSS tab. `activeTab` changes, so `current.language` becomes `css`, but `useSourceText` clears its `text` only in its effect. The first render after the click therefore mounts the new `TabPanel` with the old TSX text passed to `SourceView` as `language="css"`, and that wrong highlight is committed and painted before the effect's `setText(null)` replaces it with the loading box. If the previous tab had failed, the new tab shows "This file could not be loaded" for that one commit instead. The text should be keyed to the tab it was fetched for, e.g. state `{ tab, text }`, with `null` returned when `state.tab !== tab`.
- evidence: read
- severity: low
- fix: apps/site/WeaselDemos.tsx
- size: function
- cause: fetched text not keyed to its tab
- confidence: sure

## The resize corner promises a reset that a keyboard user cannot reach
- where: apps/site/DemoFrame.tsx:128 (ResizeHandle onKeyDown), apps/site/DemoFrame.tsx:139 (a11y label)
- scenario: the corner handle is the only keyboard stop, and its label says "drag, or use the arrow keys. Double-click to reset." `onKeyDown` handles the arrow keys only, so no key (Escape, Enter, Home, Delete) calls `apply(null)`. A size left by a pointer drag is any number of pixels, so arrows in 16 px steps cannot bring it back to exactly 0 either. A keyboard-only reader cannot restore the stage's size, and docs/unruled.md:2661 lists a double-click reset among the handle's affordances without ruling out a key for it. One key (Enter or Home, say) should reset, and the label should name it.
- evidence: read
- severity: low
- fix: apps/site/DemoFrame.tsx
- size: line
- cause: reset bound to dblclick only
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

<!-- done: 2 findings, files read: 25 -->
