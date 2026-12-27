## Opening a shared index page expands the canonical title's folder only
- where: packages/forge/src/shell/tree/StoryTree.tsx:75 (useRouted)
- scenario: Give two story files different titles and distinct story exports under the same explicit meta id, as supported by indexEntries. With both titles visible, activate the second title's component row. Both folders' links open the same page, but the route uses the first title for expansion. The clicked folder stays closed even though activating a component row is meant to open it.
- evidence: read
- severity: medium
- size: function
- cause: route ancestry uses one title for a shared page
- confidence: sure

## Captured fixed overlays acquire the scroller as their containing block
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Open a fixed dialog rendered within a story's scroller and export marks. Live, the shell CSS makes the full story host the dialog's containing block. In the export, the scroller's translate establishes a closer containing block even at zero scroll, so a full-size fixed backdrop uses the scroller's client dimensions. With scrollbars or a nonzero scroll offset the dialog and its backdrop can shift or shrink relative to the marks placed on them.
- evidence: read
- severity: medium
- size: function
- cause: scroll compensation transforms the containing block
- confidence: sure

## A cross-package story can stay inside a closed folder on direct navigation
- where: packages/forge/src/shell/tree/StoryTree.tsx:75 (useRouted)
- scenario: Put the primary story file for `ui/Bar` in the UI package, add another story with the same title in Labkit, and add a UI component titled `other/Bar`. In Components, disambiguation puts `ui/Bar` under a UI-scoped `ui` folder. Open the Labkit story's URL with no saved folds. The route derives Labkit from the story file, so the UI-scoped folder stays closed and hides the current story.
- evidence: read
- severity: medium
- size: function
- cause: route scope follows the story file instead of its component row
- confidence: sure

## A breadcrumb reveals another package's folder when the source package is hidden
- where: packages/forge/src/shell/tree/sidebarViews.ts:63 (unhiddenFor)
- scenario: Use the same-path folder setup in folderReveal.test.ts, with `ui/X` and `X` in package A and `ui/Gallery` and `Gallery` in package B. Open package A's story, turn A off, and click the `ui` breadcrumb in that open trial. Because B has a visible descendant, unhiddenFor leaves A off and the reveal scrolls to B's `ui` folder. The source story's folder is the one this breadcrumb names.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: unhiding checks the path without the breadcrumb's source
- confidence: sure

## The package filter leaves a hidden parent's index link in Tree view
- where: packages/forge/src/shell/tree/buildTree.ts:129 (buildTree)
- scenario: Use the sidebarViews.test.ts setup with `ui/Editor` in UI and `ui/Editor/Toolbar` in Labkit, then hide UI. Tree still needs an Editor folder to show Toolbar. It attaches Editor's index link from the unfiltered facts even though no Editor story remains visible, so activating the folder opens the hidden component's page. Components has no Editor component row in this state.
- evidence: read
- severity: medium
- size: function
- cause: descendant folders inherit pages for titles absent from the filtered index
- confidence: sure

## A nested resource can make a scroller overflow without updating its keyboard affordance
- where: packages/forge/src/shell/useOverflowing.ts:17 (useOverflowing)
- scenario: Render an image with intrinsic dimensions inside a fixed-size wrapper in a story. When the image loads and extends beyond the wrapper and scroller, the scroller and direct child's sizes can both stay fixed. No DOM mutation occurs on image load, so the hook keeps its previous answer and StoryScroller omits the intended tab stop and named region.
- evidence: read
- severity: medium
- fix: packages/forge/src/watchContent.ts
- size: function
- cause: observes direct box sizes and DOM mutations but misses nested layout changes
- confidence: sure

## A history jump across a reload boundary can stop one story short
- where: packages/forge/src/shell/useRoute.ts:279 (swapsCrossed)
- scenario: Open A, swap its trial to B and then C, reload on C, and swap that trial to D. Use the browser's history menu to jump from D back to B. The swap count spans two swaps, but only C-to-D is recorded in memory. RouteOpener replays D-to-C, then tries its stamp-based fallback using the pre-replay trial id, which the replay already replaced. With one trial the URL ends on B while the trial shows C.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: design
- cause: partial replay and stamp fallback use different trial state
- confidence: sure

## Browser Back discards a knob change made within the debounce window
- where: packages/forge/src/shell/useRoute.ts:113 (replaceRouteParams)
- scenario: Navigate to a second story, adjust a knob, and press browser Back before the 250 ms write. The popstate listener cancels the pending write after leaving the edited entry. Forward returns to the entry with its previous knob value, even though the edited value was already shown in the trial. Navigating via the sidebar instead flushes the same pending edit before leaving.
- evidence: read
- severity: medium
- size: design
- cause: browser history traversal drops the outgoing parameter write
- confidence: sure

## Replacing a workshop importer keeps the previous module for an already loaded story
- where: packages/forge/src/shell/storyLoads.ts:203 (useStoryLoads)
- scenario: Mount Workshop with an importers prop providing Button.stories.tsx and open Button. Rerender Workshop with a new importer for that path returning a different component with the same story id and metadata. Workshop's changes prop is optional. The hook looks for newly supplied missing importers only, so Button keeps rendering the old story, and subsequent requests still join the cached old module.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyImports.ts
- size: function
- cause: successful imports are keyed by path without importer invalidation
- confidence: sure

## Exported marks miss the sticky API column after scrolling
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Open a wide component index showing its API column, scroll the story body down several hundred pixels, and mark an API property while the column is pinned at the top of the story scroller. The mark is saved at the scrolled content offset. The export makes that scroller overflow visible, so the sticky column sticks relative to a different scrollport and no longer occupies the location the mark records.
- evidence: read
- severity: medium
- size: function
- cause: full-content capture removes the sticky element's scrollport
- confidence: sure

## Files read
packages/forge/src/shell/storyLoads.ts
packages/forge/src/shell/storyMarks.ts
packages/forge/src/shell/storyShow.ts
packages/forge/src/shell/tree/StoryTree.tsx
packages/forge/src/shell/tree/buildComponents.ts
packages/forge/src/shell/tree/buildTree.ts
packages/forge/src/shell/tree/folderReveal.ts
packages/forge/src/shell/tree/openStory.ts
packages/forge/src/shell/tree/sidebarViews.ts
packages/forge/src/shell/tree/treeRows.tsx
packages/forge/src/shell/treeReveal.ts
packages/forge/src/shell/trialFrames.ts
packages/forge/src/shell/useOverflowing.ts
packages/forge/src/shell/useRoute.ts
packages/forge/src/shell/useStoryRegistry.ts
<!-- done: 10 findings, files read: 15 -->
