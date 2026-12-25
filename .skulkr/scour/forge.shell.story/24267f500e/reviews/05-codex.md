## Narrow trial titles leave invisible breadcrumb buttons in the tab order
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Shrink or zoom out a trial titled with several long folder names until the title bar clips later crumbs. The flex items have no way to collapse or wrap, and each folder button stays a tab stop even where the clipping cuts off its whole label and focus ring. Keyboard navigation should either reveal the focused crumb or skip controls that cannot be seen.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Crumbs.css, packages/forge/src/shell/Crumbs.tsx
- size: design
- cause: visual clipping of interactive descendants
- confidence: sure

## Framed story actions can be pressed before there is a story to receive them
- where: packages/forge/src/shell/FrameView.tsx:186 (FrameView)
- scenario: Open an isolated trial whose instrument schema is already loaded, then immediately press an action in its params while its new iframe is still starting. The action callback is installed even when the link is null, so the press silently disappears. While the frame cannot handle a press, the control should be unavailable or the press should be delivered once it can handle it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx, packages/forge/src/shell/frameActions.ts
- size: design
- cause: action availability is independent of frame readiness
- confidence: sure

## Back can leave a trial on the story that replaced its index
- where: packages/forge/src/shell/IndexTrial.tsx:30 (IndexTrial)
- scenario: Open an index in two trials, then click a story in one index while the URL names that index. The click replaces that trial, and its history entry records only an in-place swap. On Back, RouteOpener sees that the other trial still shows the index and returns without restoring the swapped trial. Back should restore the index in the trial the click changed.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/IndexTrial.tsx, packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: design
- cause: in-place history lacks a trial identity
- confidence: sure

## URL reads discard JSON knob changes involving explicit undefined fields
- where: packages/forge/src/shell/RouteKnobs.tsx:54 (KnobSync)
- scenario: A story uses a custom JSON knob whose default is an empty object and whose options distinguish an omitted field from an own field with value undefined. A link carrying the knob with that own field is valid and decodes with the field present. KnobSync compares it equal to the current empty object, skips the write, and rewrites the URL without the explicit field. The URL writer already preserves this distinction for JSON knobs.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/RouteKnobs.tsx, packages/forge/src/route/url.ts
- size: function
- cause: URL reader and writer use different JSON equality
- confidence: sure

## A loaded story that initializes to null is initialized twice
- where: packages/forge/src/shell/StoryTrial.tsx:38 (StoryTrial)
- scenario: Open a loaded document instrument whose initializer returns null as its legitimate empty state. Labkit runs documentInstrument.initialState before mounting the trial, then StoryTrial treats that same null as evidence of an unseeded trial and calls the initializer again. An initializer may allocate or read external state even when its result is null. The trial should distinguish a provisional trial that needs seeding from one that has already initialized.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/shell/documentInstrument.tsx
- size: design
- cause: null conflates a valid state with missing initialization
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
