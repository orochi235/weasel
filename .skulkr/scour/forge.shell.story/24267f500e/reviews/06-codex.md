## Reloading a rendered isolated story can expose its replacement before it paints
- where: packages/forge/src/shell/FrameView.tsx:172 (FrameView)
- scenario: Reload a visible isolated story after it has painted. The generation change cleans up the old frame and sets pending to true, then mounts a replacement with data-pending. The next effect in the same commit still sees pending=false from the old frame and removes the replacement's attribute. The new iframe should stay hidden until its own rendered message.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending state shared across frame lifetimes
- confidence: sure

## A cleared story state is seeded again when its trial body remounts
- where: packages/forge/src/shell/StoryTrial.tsx:38 (StoryTrial)
- scenario: Use the Counter fixture's Clear button, which writes null, then remount the trial body over the same lab record. StoryTrial treats that stored null as an uninitialized provisional trial and writes the opening count back. The explicit clear should survive the remount.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/documentInstrument.tsx
- size: design
- cause: null doubles as stored state and initialization sentinel
- confidence: sure

## Story initializers run before the knobs from a deep link are applied
- where: packages/forge/src/shell/RouteKnobs.tsx:55 (KnobSync)
- scenario: Open the Counter fixture through a route with label=taps. A ready instrument opens with its default config and seeds the count from clicks. A provisional instrument likewise captures the config for its seed during the first StoryTrial render. The route changes the label to taps afterward, leaving an opening count of 6 where the initializer run with the linked config would give 4.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx, packages/forge/src/shell/StoryTrial.tsx
- size: design
- cause: route knobs applied as edits after trial initialization
- confidence: sure

## Narrow trials clip breadcrumb links that remain in the tab order
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Put a story with several folder segments in a narrow trial. Each no-wrap folder button keeps its text's minimum width, while the breadcrumb container clips overflow. Tab still reaches folder buttons beyond the visible end, where the focus outline and label can both be clipped. Every keyboard-reachable folder should become visible when focused.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping focusable breadcrumb overflow
- confidence: likely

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
