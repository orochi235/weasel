## A render fault persists after the user restores the global that triggered it
- where: packages/forge/src/shell/StoryTrial.tsx:47 (StoryTrial), packages/forge/src/shell/StoryBody.tsx:22 (StoryBody)
- scenario: An inline story renders in light mode and throws in dark mode. After switching the toolbar back to light, StoryBody receives working globals but StoryHost keeps displaying the caught fault because the reset key only tracks trial config and state. A live copy has the same problem when a lens argument changes independently of the trial config.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/shell/StoryBody.tsx
- size: function
- cause: boundary retry key excludes inputs supplied to the actual story body
- confidence: sure

## A provisional inline story's initializer can fail outside its story boundary
- where: packages/forge/src/shell/StoryTrial.tsx:40 (StoryTrial)
- scenario: Open a story while its instrument is still loading, then let its initialState throw, as covered for isolated stories in FrameController.test.tsx. The provisional trial's null state sends execution through this effect, and the exception bypasses StoryHost and the onError callback. A framed trial reports a fault for that same initializer failure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: function
- cause: initializer runs in an unguarded effect above the story boundary
- confidence: sure

## Breadcrumb overflow clips the keyboard focus outline
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Tab to the first folder button in a normal, untruncated breadcrumb. The parent's overflow clip cuts off the outline beyond the button's top, bottom and leading edges because the outline is offset outside the button and the flex container has no surrounding padding.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Crumbs.css
- size: line
- cause: outward focus outline inside a tight overflow clip
- confidence: sure

## Opening a story from a live index copy replaces the source trial
- where: packages/forge/src/shell/IndexTrial.tsx:25 (IndexTrial)
- scenario: Focus a plain story link in a live copy of a component index and activate it. The same open callback is shared with the source view, so the action swaps the source index trial and changes the workshop URL. An isolated index copy receives no trial id in FrameView, so its equivalent open message leaves the source trial and route alone.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/IndexTrial.tsx
- size: function
- cause: source navigation callback reused for comparison copies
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

<!-- done: 4 findings, files read: 10 -->
