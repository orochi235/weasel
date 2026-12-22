## Index specimens drop story-level globals
- where: packages/forge/src/frame/index/IndexPage.tsx:59 (IndexStory)
- scenario: A story declares a global override and reads that key from its render context. Its standalone session receives the override, while the default specimen and every variant receive the workshop value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: story globals omitted from cell context
- confidence: sure

## A specimen initializer can take down the entire index page
- where: packages/forge/src/frame/index/IndexPage.tsx:40 (IndexStory)
- scenario: An initialState callback throws for an enum value selected by the generated variants. The initializer runs above StoryHost, so its failure blanks the framed page through PageBoundary instead of showing a fault in that variant cell and preserving the other stories.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell initialization outside its error boundary
- confidence: sure

## Centered specimens can clip the start of oversized content
- where: packages/forge/src/frame/index/index.css:111 (.fg-index-cell__stage)
- scenario: View a centered story with a fixed-width specimen on a narrow trial. The stage is capped by the trial width, and a flex child that cannot shrink is centered across both edges. Horizontal scrolling cannot reach the part before the scroll origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe centering inside a scroll container
- confidence: sure

## String literal values can receive unrelated type-definition tooltips
- where: packages/forge/src/frame/index/TypeText.tsx:44 (TypeText)
- scenario: An API table contains a definition for Mode as well as a prop whose type is the string literal 'Mode'. TypeText attaches the definition to the literal's contents as though the prop referenced the Mode type.
- evidence: read
- severity: low
- fix:
- size: function
- cause: identifier matching ignores TypeScript token context
- confidence: sure

## A failed framed index never retries when its globals change
- where: packages/forge/src/frame/index/startIndex.tsx:39 (PageBoundary.render)
- scenario: A custom index throws with one theme selected, then the user switches to a theme its page supports. The shell clears the render fault on the new input and startIndex reuses the failed boundary, which continues returning null and reports no new fault.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page boundary has no input reset
- confidence: sure

## A failed first render can announce that the index is ready to audit
- where: packages/forge/src/frame/index/startIndex.tsx:98 (startIndex)
- scenario: The custom index throws during its initial render. PageBoundary catches it within the React commit and sends a fault, so flushSync can return and schedule rendered for the empty wrapper. The shell then releases queued accessibility audits against the empty wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness follows a commit even if the boundary caught its failure
- confidence: sure

## Fullscreen cells miss overflow changes beneath a stable wrapper
- where: packages/forge/src/frame/index/useFullscreenFit.ts:31 (useFullscreenFit)
- scenario: A fullscreen specimen renders a wrapper sized to 100% of the stage, with visible overflow. Expanding a nested details section makes its content taller than the trial with no change to the wrapper's box. Neither the resize observer on the wrapper nor the direct-child mutation observer schedules a fit, so the cell gains an inner scrollbar instead of showing the expanded content whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observers only track direct child boxes and membership
- confidence: sure

## Framed index pages lose configured library labels and tints
- where: packages/forge/src/frame/mountFrame.tsx:95 (mountFrame)
- scenario: A project's configured library maps a file's path to a label different from the title prefix and gives it a tint. Opening the same component index in the workshop and in a frame produces different library badges. The frame resolves the label from the title and LibraryBadge has only the default tint lookup in that document.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/LibraryBadge.tsx, packages/forge/src/story/indexBundle.ts, packages/forge/src/shell/frameLink.ts, packages/forge/src/protocol/messages.ts
- size: design
- cause: library metadata never crosses the frame boundary
- confidence: sure

## Framed index pages omit dependency and history information
- where: packages/forge/src/frame/index/startIndex.tsx:66 (startIndex)
- scenario: A component has a graph entry with dependencies and git history in the workshop. The same index in a frame, including a custom index using Dependencies or History, renders neither section because its environment is always built with a null graph.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/frameLink.ts, packages/forge/src/protocol/messages.ts
- size: design
- cause: graph data never reaches the framed index environment
- confidence: sure

## Config changes discard the only report of an asynchronous action failure
- where: packages/forge/src/frame/storySession.tsx:135 (createStorySession.runAction)
- scenario: An action writes a config value via setConfig, then awaits a task which rejects after the shell sends the config update back. Its fault carries the sequence from before the action's write. The shell drops that fault as stale, but the newer config message only renders the story and never reruns the failed action.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/frameLink.ts, packages/forge/src/protocol/messages.ts
- size: design
- cause: action failures use render-input staleness rules
- confidence: sure

## A failed initial state calculation is skipped on the next story input
- where: packages/forge/src/frame/storySession.tsx:110 (createStorySession.init)
- scenario: A story's initialState requires a selected item to exist, but the restored default selection points at an item that has gone away. Init faults. After the user selects a valid item, setConfig sees initialized already set and renders with null state, without giving initialState a chance to seed state with the corrected selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initialization marked complete before deriving state
- confidence: sure

## Files read

packages/forge/src/frame/index/IndexApi.tsx
packages/forge/src/frame/index/IndexPage.tsx
packages/forge/src/frame/index/LabBadge.tsx
packages/forge/src/frame/index/LibraryBadge.tsx
packages/forge/src/frame/index/TypeText.tsx
packages/forge/src/frame/index/api.css
packages/forge/src/frame/index/envContext.ts
packages/forge/src/frame/index/index.css
packages/forge/src/frame/index/indexEnv.ts
packages/forge/src/frame/index/startIndex.tsx
packages/forge/src/frame/index/useFullscreenFit.ts
packages/forge/src/frame/index/variants.ts
packages/forge/src/frame/mountFrame.tsx
packages/forge/src/frame/safeOverride.ts
packages/forge/src/frame/storySession.tsx

<!-- done: 11 findings, files read: 15 -->
