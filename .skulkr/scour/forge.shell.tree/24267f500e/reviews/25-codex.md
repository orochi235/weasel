## A replaced importer keeps serving the old story module
- where: packages/forge/src/shell/storyLoads.ts:150 (useStoryLoads)
- scenario: Mount a Workshop with an importer for a story file, open its story, then supply a new importer for that same file via the Workshop's importers prop. The successful promise remains in imports, and the already loaded story stays in state. Even a later request for an entry from that file reads the old module. Replacing the importer should invalidate every entry that read it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: importer identity is excluded from load invalidation
- confidence: sure

## An RTL scrollbar shifts the exported story away from its marks
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Export a right-to-left story with a classic vertical scrollbar on the left. measureStory subtracts the scrollbar's clientLeft to express the host's left edge in content coordinates. The capture moves the host to that edge and sizes the copied scroller to clientWidth, but only translates the scroller by the negative raw scroll offset. Removing the scrollbar also removed the inset that used to place the content, so the capture clips or shifts content left by the scrollbar width while the marks retain their content coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capture drops the scroller's client inset
- confidence: likely

## Clicking a component that shares an index page can leave its own folder closed
- where: packages/forge/src/shell/tree/StoryTree.tsx:75 (useRouted)
- scenario: Give two distinct story titles the same explicit meta id and distinct story exports, so they share an index page. Click the second component's row while both folders are closed. openIndex removes the row's temporary fold toggle and opens the shared page. The route's ancestor set comes from the page's first title, so the first component expands and the clicked one remains closed. The clicked component should expand.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: routing a shared page loses the activated title
- confidence: sure

## A visible package can divert a breadcrumb away from the hidden package it came from
- where: packages/forge/src/shell/tree/sidebarViews.ts:56 (unhiddenFor)
- scenario: In Components, two packages have folders at the same path, as in the shared-folder StoryTree fixture. Keep a trial from the second package open, turn that package off, and click the trial's breadcrumb for the shared path. The first package still has an entry underneath, so unhiddenFor returns nothing. The fallback in rowAt then reveals the first package's folder. The breadcrumb should restore the source package and expand its folder.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: package restoration ignores the breadcrumb's source story
- confidence: sure

## The same story title can send a gallery breadcrumb to the Components view's row
- where: packages/forge/src/shell/tree/folderReveal.ts:48 (revealedRowIn)
- scenario: Use the mixed Kit/Button fixture with Primary in Components and Permutations in Gallery. With Components selected, click the Button breadcrumb from a trial showing Permutations. The Components row matches Button by path even though its descendants lack Permutations, so the search ends before Gallery can supply the row that contains the source. The source row should win when the two views represent the same path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-view path fallback precedes source matching in other views
- confidence: likely

## Same-story navigation records a phantom swap if the history push is refused
- where: packages/forge/src/shell/useRoute.ts:187 (setRoute)
- scenario: With the URL already naming B, use a focused trial showing A to open B in place. Safari can refuse the pushState call after its history write limit is reached. writeHistory swallows the failure, yet setRoute stamps the current entry as a new step and updates the swap ledger as if the push succeeded. If replaceState succeeds, the old history entry also loses its original stamp. A refused push should leave the browser entry and swap ledger aligned.
- evidence: read
- severity: low
- fix:
- size: function
- cause: history mutations discard their success result
- confidence: sure

## An overflow change inside a fixed-size child can leave story scrolling inaccessible from the keyboard
- where: packages/forge/src/shell/useOverflowing.ts:17 (useOverflowing)
- scenario: Render a story with a fixed-size wrapper and a nested image whose intrinsic dimensions arrive after the first measurement. If that image overflows the wrapper and story scroller, neither the scroller nor its direct child's box needs to resize, and image loading need not mutate the DOM. watchContent never calls check in that case, so StoryScroller leaves off its tab stop and region label even though the user can now scroll.
- evidence: read
- severity: medium
- fix: packages/forge/src/watchContent.ts
- size: function
- cause: only the scroller and direct child boxes are observed
- confidence: sure

## Returning a story to iframe rendering can reuse its old frame schema
- where: packages/forge/src/shell/useStoryRegistry.ts:78 (useStoryRegistry)
- scenario: Open an isolated story so its frame reports a schema, remove isolate in the live index so it renders from an importer in the document, then restore isolate after changing the story's controls while it was in the document. The registry retains the first frame's ready record because neither the frame URL nor the load generation changed. It now reports the replacement frame ready while advertising the old controls, so route synchronization can write params using the stale schema before the new frame reports.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyFileLoads.ts
- size: function
- cause: readiness invalidation misses changes of rendering mode
- confidence: sure

## The routed story's package can disagree with the package of the folder that contains it
- where: packages/forge/src/shell/tree/StoryTree.tsx:75 (useRouted)
- scenario: In Components, give ui/Editor a primary story in package A and an example in package B under the same title. Give package A a second component ending in Editor so the two rows need disambiguating and ui/Editor groups under a scoped ui folder. Open the package-B example from its permalink. buildComponents groups it with the primary in package A's folder, but the route opens only folders unscoped or scoped to package B. The routed example is hidden by its own collapsed ancestor.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts
- size: function
- cause: expansion infers scope from the file rather than the displayed ancestry
- confidence: sure

## PNG annotation exports lose externally loaded story fonts
- where: packages/forge/src/shell/storyMarks.ts:154 (captureHost)
- scenario: Export a marked story using the kit's Oswald font from a stylesheet with an external WOFF2 URL. captureHost copies the font rule verbatim, so labkit rasterizes an SVG image with a font dependency it cannot load in image mode. Text uses a fallback with different glyphs and metrics, and marks can land beside the wrong text. The PNG should preserve the font used by the live story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureLive.ts
- size: design
- cause: serialized font rules retain external resource URLs
- confidence: sure

## A failed story import prevents retrying by reopening a story from that file
- where: packages/forge/src/shell/storyLoads.ts:96 (requestFile)
- scenario: Open a story from a file with two stories and an importer that rejects once before recovering. The rejection is cached as a fault against both siblings, even if the other has never been opened. Opening that other story, or closing and reopening the original, mounts StoryLoad with a fault and it never calls request. The retry-on-request behavior in useRetriedImports cannot be reached from either story's pending face, so a transient failure keeps both broken until the file is explicitly reloaded or an index page happens to retry it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/documentInstrument.tsx
- size: function
- cause: cached import faults suppress future load requests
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

<!-- done: 11 findings, files read: 15 -->
