## An RTL capture shifts scrolled content under a left-side scrollbar
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Capture a right-to-left story with both horizontal overflow and a classic vertical scrollbar on the left. The measured host position subtracts clientLeft to keep host overlays in content coordinates. The copy removes the scrollbar with overflow:visible and reduces the scroller to its client width, but its translation only reverses scrollLeft. The story pixels move left by the missing scrollbar inset, so marks on the scrollable content no longer line up with them.
- evidence: read
- severity: low
- size: line
- cause: capture removes the scrollbar's layout inset
- confidence: likely

## Revealing a hidden package's breadcrumb can open another package's folder
- where: packages/forge/src/shell/tree/StoryTree.tsx:144 (StoryTree reveal)
- scenario: In Components, package A has titles `ui/X` and `X`, and package B has `ui/Gallery` and `Gallery`, so both packages get a scoped `ui` folder. Open A's `ui/X` story, hide A, and click its `ui` breadcrumb. B still has a visible story under `ui`, so unhiddenFor leaves A hidden. revealedRowIn cannot find the originating story and opens B's folder. The breadcrumb should reveal the folder containing A's story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: package restoration tests all descendants without considering the originating story
- confidence: sure

## A secondary-file story can stay behind a closed Components folder when deep-linked
- where: packages/forge/src/shell/tree/StoryTree.tsx:74 (useRouted)
- scenario: Give `ui/Button` a primary file from package A and a secondary story file from B. Give package A another title ending in `Button` so Components widens the labels and creates a scoped `ui` folder. Open the secondary story's URL with fresh fold preferences. The scoped parent is labeled for A because its component uses the primary file, but useRouted supplies B to isOpen, so the ancestor remains closed and hides the active row.
- evidence: read
- severity: medium
- size: function
- cause: route uses the story's package while the folder uses the component's primary package
- confidence: sure

## A shared component page can leave the activated alias folder closed
- where: packages/forge/src/shell/tree/StoryTree.tsx:124 (openIndex)
- scenario: Two titles share an index page because their story ID prefixes match, which indexEntries supports. In Components, activate the closed folder of the noncanonical title. The handler removes the ordinary expansion, then opens the shared page. useRouted only has the page's canonical title, so the alias remains closed even though the clicked row represents the selected page.
- evidence: read
- severity: medium
- size: function
- cause: expansion tracks the canonical route title and loses the activated folder
- confidence: sure

## Capturing a scrolled story moves fixed-position controls with its content
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: A scrollable story includes an in-tree fixed control, using the same positioning pattern as the Select story's `topEdge` wrapper. Live, the story host's paint containment anchors it at the host's visible top while the story scroller moves. In the export, the scroller's translate establishes a new containing block for the fixed control and offsets it by the reverse scroll amount, which puts it at the top of the full content instead of at its live position relative to the marks.
- evidence: read
- severity: medium
- size: design
- cause: unscrolling with a transform changes the fixed-position containing block
- confidence: sure

## A refused history push still overwrites the route and records a swap
- where: packages/forge/src/shell/useRoute.ts:187 (setRoute)
- scenario: Keep the URL on story A while a different focused trial shows B, then click A to swap B in place. If the browser refuses pushState, writeHistory swallows the exception and setRoute still stamps the next step and clears forward swap records. If replaceState succeeds, the existing entry's params and metadata are overwritten. Even if it fails too, the in-memory swap is recorded at a step the browser never added. Back cannot replay the swap as recorded.
- evidence: read
- severity: low
- size: function
- cause: setRoute updates its bookkeeping without checking that the history entry was created
- confidence: sure

## A nested image can make a story scrollable without adding its keyboard tab stop
- where: packages/forge/src/shell/useOverflowing.ts:17 (useOverflowing)
- scenario: A story rendered in StoryScroller has a fixed-size direct wrapper and an initially unsized image inside it. The image loads wider than the wrapper and creates horizontal scrolling. The scroller and wrapper retain their box sizes and loading the image changes no DOM attributes, so watchContent never triggers another measurement. StoryScroller continues omitting its tabIndex and region label despite the newly scrollable content.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useOverflowing.ts, packages/forge/src/watchContent.ts
- size: function
- cause: observation misses intrinsic size changes below a fixed-size direct child
- confidence: sure

## Opening a second copy of a loading index page restarts preparation for both copies
- where: packages/forge/src/shell/storyLoads.ts:61 (requestIndex)
- scenario: Open a component index with multiple stories and a slow async prepare hook, then Shift-click its row before preparation finishes. Each mounted pending face requests the same page. The second request shares the imports but starts a second bundle preparation under the same sources and invalidates the first token. When the first preparation completes, neither face can use its result and both still wait for the redundant preparation.
- evidence: read
- severity: low
- size: function
- cause: the index load cache tracks supersession tokens without sharing the in-flight bundle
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

<!-- done: 8 findings, files read: 15 -->
