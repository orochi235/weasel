## Narrow breadcrumb titles can hide keyboard focus
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Narrow a trial displaying a deeply nested story until a folder button lies past the visible title. Tab can still land on that button because overflow only clips the display, leaving its label and focus ring hidden unless the browser scrolls the title. If it scrolls, earlier breadcrumb steps are displaced with no visible scroll affordance. Every reachable folder control should have a visible focus target.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Crumbs.tsx
- size: design
- cause: clipped interactive breadcrumb
- confidence: likely

## A story's whole-config write clears the trial's global pins
- where: packages/forge/src/shell/StoryTrial.tsx:59 (StoryTrial)
- scenario: Pin Mode to Dark in a trial whose workshop follows Light. Have the story reset its settings with setConfig('', { label: 'Reset' }), the root replacement form supported by the lab's path writer and exercised by the lens config tests. The guard passes the empty path, and the replacement drops $globals, so the story switches to Light. Replacing the story's settings should preserve the trial-owned pins.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/frameLink.ts, packages/forge/src/story/forgeKeys.ts
- size: function
- cause: reserved-key guard misses root replacements
- confidence: sure

## An explicit URL knob can leave the trial using its automatic value
- where: packages/forge/src/shell/RouteKnobs.tsx:54 (KnobSync)
- scenario: A knob has a stored manual value of 4 and an automatic value of 10 after the user turns Auto on. Type a URL setting the knob to 4 while the trial is open. The raw config still holds 4, so the equality check skips setConfig and the Auto membership survives. The story keeps seeing 10 even though the URL explicitly asks for 4. The explicit write should leave Auto as a manual write from the controls does.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/RouteKnobs.tsx
- size: function
- cause: raw-value comparison ignores Auto membership
- confidence: sure

## Linked knob values arrive too late for an in-document story's initializer
- where: packages/forge/src/shell/StoryTrial.tsx:38 (StoryTrial)
- scenario: Open a cold link with ?count=8 to a story whose default count is 2 and whose documented initialState(config) creates that many items. The provisional instrument holds null state. When the loaded instrument first renders, StoryTrial captures the default config in its seed closure. RouteKnobs applies 8 in an effect from that same commit, after the seed has already captured 2. The story opens with count 8 but has two initial items. The initializer should receive the linked opening config.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/RouteKnobs.tsx, packages/forge/src/shell/documentInstrument.tsx
- size: design
- cause: opening config is applied separately from state initialization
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
