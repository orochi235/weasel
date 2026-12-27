## A hidden component's index page stays actionable in Tree
- where: packages/forge/src/shell/tree/buildTree.ts:129 (buildTree)
- scenario: Turn off the package containing all stories titled `ui/Button` while keeping another package's `ui/Button/Examples` visible. The descendant creates the Button folder, and the full-index facts attach the hidden Button component's page. Clicking Button opens that hidden component. Components omits its row entirely. The test that keeps a hidden primary file's page has a visible story with the exact component title, which this case lacks.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: page eligibility taken from the full index instead of the visible titles
- confidence: sure

## A secondary-file story opens the wrong package's folder on a deep link
- where: packages/forge/src/shell/tree/StoryTree.tsx:74 (useRouted)
- scenario: Take the two packages' widened `ui` folders from the scoped-folder test. Add a story titled `ui/x` from package B alongside the primary file `x.stories.tsx` in package A. Open the B story's URL in Components with default folds. Its component row belongs to A by primary-file ownership, but route expansion uses B, keeping the story hidden in A's collapsed folder and opening B's unrelated `ui` folder.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: route expansion uses the story file's package instead of the ancestor row's ownership
- confidence: sure

## Revealing a breadcrumb can scroll to another package's folder
- where: packages/forge/src/shell/tree/StoryTree.tsx:144 (reveal)
- scenario: With the two scoped `ui` folders from the breadcrumb tests, open the story in package A and turn off A's package chip. Click its `ui` breadcrumb. Because B still has a story under `ui`, unhiddenFor returns nothing. The origin story is absent from the searched nodes, so revealedRowIn opens and scrolls to B's `ui` even though the breadcrumb identifies A's story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/sidebarViews.ts, packages/forge/src/shell/tree/folderReveal.ts
- size: function
- cause: package visibility is decided by the path alone before resolving the source story
- confidence: sure

## Right-to-left exports shift content left by the classic scrollbar width
- where: packages/forge/src/shell/storyMarks.ts:165 (captureHost)
- scenario: Combine the RTL scrolling and classic-scrollbar browser fixtures by making the wide RTL story tall enough to overflow vertically. On a browser with a classic scrollbar on the left, measureStory correctly subtracts clientLeft for the host's shown origin. The export removes the scrollbar and sizes the copy to clientWidth, but never gives the copied scroller back its left inset. Content sits one scrollbar width to the left of its annotation coordinates and can be cropped.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: the cloned scroller loses the live client origin
- confidence: sure

## An index page export moves its sticky API column away from its marks
- where: packages/forge/src/shell/storyMarks.ts:165 (captureHost)
- scenario: Open a wide component index page that shows its sticky API column, scroll the story down, and place a mark on a row of that column. The live column sticks to the top of the story scroller, but the capture changes that scroller to overflow:visible without preserving the column's sticky offset. In the exported whole-content image the column lays out near the top while the mark stays at the scrolled content coordinate.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: function
- cause: capture drops the scroll container that supplies sticky positioning
- confidence: sure

## A refused same-story history push can leave a swap recorded on the wrong entry
- where: packages/forge/src/shell/useRoute.ts:188 (setRoute)
- scenario: Keep two story trials open with the URL already naming B and focus the A trial. Click B while Safari is rejecting history writes at its rate limit. The trial swap has already happened and the same-story push can fail. setRoute still advances the internal step and stores the swap under it. Back cannot cross the intended new entry because the browser never created it.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts
- size: function
- cause: navigation bookkeeping proceeds after a refused history write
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
<!-- done: 6 findings, files read: 15 -->
