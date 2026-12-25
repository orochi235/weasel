## A generation change can briefly show an empty replacement iframe
- where: packages/forge/src/shell/FrameView.tsx:172 (FrameView)
- scenario: Reload a story after its frame has rendered while the view stays mounted. The generation change drops the old frame and inserts its replacement with data-pending, but the following effect runs in the same commit with pending=false from the previous document and removes the attribute. The replacement should stay hidden until it renders or faults.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/FrameView.tsx
- size: function
- cause: pending state belongs to the view instead of the mounted document
- confidence: likely

## Narrow trial titles can hide the story name and breadcrumb controls
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Open a story with a long folder breadcrumb in a narrow trial and tab through its folder controls. The flex row clips at its end, with no wrapping or story-name priority, so the story name can disappear and the buttons can still receive focus while clipped. The title should identify the story and show any focused control.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Crumbs.tsx
- size: function
- cause: clipping the whole interactive breadcrumb row
- confidence: sure

## Third-level globals never get a toolbar control
- where: packages/forge/src/shell/GlobalsToolbar.tsx:83 (GlobalsToolbar)
- scenario: Declare mode at the top level, contrast under mode, and palette under contrast. All three declarations participate in global resolution, but the toolbar only opens popovers for top-level parents and palette disappears from its lab-wide controls. Each valid parent should expose its children, or the declaration API should reject deeper nesting.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/globals.ts
- size: design
- cause: the declaration allows nesting that the toolbar does not traverse
- confidence: sure

## Story answers receive different globals from the story they describe
- where: packages/forge/src/shell/StoryTrial.tsx:69 (StoryTrial)
- scenario: Run a loaded story declaring dark mode inside a light workshop with an answers implementation that holds the supplied globals. TrialHost renders the story dark, but the answers implementation is sent light. The frame session sends its merged globals to answers, so the same story should receive its effective globals on the in-document path too.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: line
- cause: the answer effect skips the story's own globals
- confidence: sure

## A comparison copy reports its render failure as the primary story's
- where: packages/forge/src/shell/StoryTrial.tsx:110 (StoryTrial)
- scenario: Open a live comparison whose alternate mode or args throw while the main render succeeds. StoryCopy receives the same onError callback as the main StoryBody, so a caller monitoring the main trial receives an error with no way to distinguish the lens failure. Keep the copy's error in its own boundary.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: line
- cause: the copy inherits the primary render's error reporter
- confidence: sure

## Files read

packages/forge/src/shell/Crumbs.css
packages/forge/src/shell/Crumbs.tsx
packages/forge/src/shell/FrameView.tsx
packages/forge/src/shell/GlobalsToolbar.tsx
packages/forge/src/shell/IndexTrial.tsx
packages/forge/src/shell/RouteKnobs.tsx
packages/forge/src/shell/StoryBody.tsx
packages/forge/src/shell/StoryGlobalsContext.ts
packages/forge/src/shell/StoryScroller.tsx
packages/forge/src/shell/StoryTrial.tsx

<!-- done: 5 findings, files read: 10 -->
