## Replacing a successful importer keeps rendering the old module
- where: packages/forge/src/shell/storyLoads.ts:200 (useStoryLoads)
- scenario: Rerender Workshop with the same story index and a replacement importer for an existing file, such as switching between two in-memory story catalogs with the same IDs. The importer effect calls reload only for previously missing files. Already loaded stories and index pages keep the old result, and subsequent requests still use the cached successful import.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: importer changes only revisit missing files
- confidence: sure

## Routed nested components can stay hidden behind the wrong fold
- where: packages/forge/src/shell/tree/StoryTree.tsx:79 (useRouted)
- scenario: Give two components distinct titles and stories but a shared index ID, as indexEntries explicitly supports. In the Components view place the second component beneath a parent component and click its index row. Routing resolves the shared ID to the first title, so its ancestors open while the activated second component stays folded after openIndex removes its manual close.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts
- size: design
- cause: shared page ID loses the activating title
- confidence: sure

## A breadcrumb reveals the other package's folder when its own package is hidden
- where: packages/forge/src/shell/tree/sidebarViews.ts:62 (unhiddenFor)
- scenario: Use the sidebar test's two package-scoped Components folders at `ui`. Open a trial from the UI package's `ui/x` folder, turn off the UI package chip, then click `ui` in that trial's breadcrumb. Because Labkit still has a descendant at `ui/Gallery`, unhiddenFor returns no change. The source story is absent from the lookup, so rowAt falls back to the Labkit folder. The breadcrumb should restore and reveal the folder its own story sits in.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: package restoration ignores the source story
- confidence: sure

## A history jump across a reload can restore the destination in the wrong trial
- where: packages/forge/src/shell/useRoute.ts:271 (swapsCrossed)
- scenario: Swap A to B in the first trial, reload at B, then swap B to C in that trial and focus a second trial. Jump back two entries to A with the browser's Back menu. The ledger returns only C to B. RouteOpener then tries to open A using its snapshot of the trial that held C, which the replay just replaced, or falls back to the focused second trial after the hash update. The first trial should return to A.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: design
- cause: a partial replay has no destination for the unrecorded segment
- confidence: likely

## Switching out of a frame leaves its readiness available to a later frame
- where: packages/forge/src/shell/useStoryRegistry.ts:81 (useStoryRegistry)
- scenario: Run a story framed, let it report its schema, then supply document importers and later remove them while keeping the same index and frame URL. Also possible by toggling the entry's isolate setting with importers present. The original ready record survives both mode changes, so the brand-new frame is already considered ready and RouteKnobs can sync against the previous frame's schema before its own ready message arrives.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/instrumentCache.ts
- size: function
- cause: frame readiness lacks a rendering-mode key
- confidence: sure

## A capture shifts fixed controls inside the scroller away from their live position
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Put a fixed top-right control in a tall document story, then scroll down and export an annotation. The live control is fixed to the host by its paint containment. In the export the translated scroller becomes the control's containing block and its scroll-canceling translation moves the control with the content. The export should place the control at the scrolled window's position in the content, where it was visible while marking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transformed scroller creates a fixed containing block
- confidence: sure

## Captures lose CSS background images that load from ordinary URLs
- where: packages/forge/src/shell/storyMarks.ts:153 (captureHost)
- scenario: Render a swatch backed by a same-origin CSS background image such as url(./texture.png) and export it with annotations. The capture copies the rule text with its external URL, which the SVG image cannot load, so the texture disappears even though it was fully loaded in the live story. The image path only inlines pixels for img elements.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureLive.ts
- size: design
- cause: copied CSS leaves external image references
- confidence: sure

## Capture ancestor selectors lose sibling position
- where: packages/forge/src/shell/storyMarks.ts:87 (ancestorStandIns)
- scenario: Show two trials and style a swatch under the second one with a selector such as .trial:nth-child(even) .swatch. The export rebuilds the ancestor chain with each member its parent's only child. The live match is lost in the picture, changing the swatch color behind the marks.
- evidence: read
- severity: low
- fix:
- size: design
- cause: stand-ins omit the sibling context that selectors read
- confidence: sure

## Descendant layout changes can leave a story scroller out of the tab order
- where: packages/forge/src/shell/useOverflowing.ts:16 (useOverflowing)
- scenario: A story gives its top-level preview wrapper a fixed height with visible overflow and renders an unsized image farther inside. Once the image loads, it extends below the scroller's visible area. The scroller and its direct child's boxes stay the same size, and decoding the image causes no DOM mutation. The hook keeps the initial false result and StoryScroller never adds its focusable region attributes.
- evidence: read
- severity: medium
- fix: packages/forge/src/watchContent.ts
- size: function
- cause: observes direct child sizes and DOM mutations only
- confidence: sure

## Removing the API panel keeps its detached DOM in state
- where: packages/forge/src/shell/useOverflowing.ts:11 (useOverflowing)
- scenario: A mounted IndexApi receives env.api as undefined after it had rendered a table, so it returns null and its element ref clears. The hook cleans up its observers but leaves the old aside and its table reachable through measured.el until another aside is measured or IndexApi unmounts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null element bypasses measurement state reset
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
