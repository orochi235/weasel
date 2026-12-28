## A highlight survives removal of the element it outlines
- where: packages/forge/src/frame/a11yHighlight.ts:83 (place)
- scenario: Highlight a failing button, then toggle it out of the story. The mutation schedules placement using the detached button, whose rect is now zero. The overlay stays mounted with a border at the viewport origin and the old button remains referenced until the highlights are replaced or disposed.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: placement keeps detached targets
- confidence: sure

## Highlight placement misses DOM changes inside shadow roots
- where: packages/forge/src/frame/a11yHighlight.ts:153 (createA11yHighlighter)
- scenario: Highlight a button in a shadow root, then change padding on an internal fixed-size wrapper so the button moves without resizing. The document mutation observer cannot see the shadow mutation, and the body and button keep their dimensions. The outline stays at the old position until another observed event.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: document-only mutation observation
- confidence: sure

## The audit queue retains the last run’s raw DOM references
- where: packages/forge/src/frame/a11y.ts:106 (runAxe)
- scenario: Audit a workshop story with violations, then close the story and leave the workshop open. The module-level queue still holds the fulfilled raw axe result with element references from the closed story. The queue needs only completion, so the detached DOM should be collectible even if nobody runs another audit.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/a11y.ts
- size: line
- cause: raw axe result used as queue tail
- confidence: sure

## A capture replaces a story’s explicit null state with its opening state
- where: packages/forge/src/frame/capture/CaptureView.tsx:66 (CapturedStory)
- scenario: A story opens with an item selected and calls `setState(null)` when the user clears the selection. The shell serializes that null into the capture payload, but capture calls the opening-state factory and shows the item selected again.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/capture/CaptureView.tsx, packages/forge/src/vite/capture/payload.ts, packages/forge/src/shell/loupe/capturePayload.ts
- size: design
- cause: null conflates an absent state with a supplied state
- confidence: sure

## An isolated story keeps CSS from a previous globals selection
- where: packages/forge/src/frame/FrameController.tsx:70 (startFrame)
- scenario: A documented frame setup calls `target.style` to install a scoped rule only when the contrast global is enabled. Turning the global off removes the previous target and rule on a workshop host, but the isolated story reuses the target and the old rule stays active.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx
- size: function
- cause: globals target lifetime differs across host paths
- confidence: sure

## A delayed globals stylesheet write can recreate CSS after teardown
- where: packages/forge/src/frame/globalsTarget.ts:29 (createGlobalsTarget)
- scenario: A setup hands off an asynchronous theme load and calls the documented `target.style` when it completes. Close the trial or change globals before the load completes. The old target has been disposed, but the late callback appends a new stylesheet, which can affect a replacement target using the same selector and has no remaining cleanup owner.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: disposed target still accepts writes
- confidence: sure

## An empty or rejected override is still reported as applied
- where: packages/forge/src/frame/cssVars.ts:148 (createOverrides)
- scenario: Clear a frame token’s input or stop halfway through entering `rgb(1, 2`. No override declaration survives, so the computed value falls back to the theme, but the next vars report marks the token overridden because the requested string is still in the map. The shell’s in-force check gives the opposite answer.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVars.ts
- size: function
- cause: requested values stand in for accepted declarations
- confidence: sure

## An override can change a token’s dependencies without updating the report
- where: packages/forge/src/frame/cssVarsWatch.ts:74 (watchCssVars)
- scenario: Override a used color token with `var(--accent)` when the story had no previous reference to `--accent`. The rendered color now depends on the accent, but the watcher filters out the override stylesheet mutation and only revises values for names in the old report. The newly referenced token is absent or remains marked unused until an unrelated full scan.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarsWatch.ts
- size: function
- cause: override refresh reuses stale usage and name sets
- confidence: sure

## The token scanner reports literal text as a CSS variable read
- where: packages/forge/src/frame/cssVarUse.ts:10 (varRefs)
- scenario: A story’s CSS demo uses `content: "var(--example)"` to print an example. The scanner reports `--example` as a used token even though rendering the literal does not read that variable. Conversely, `color: var(/* foreground */ --ink)` reads a variable but the regexp cannot step over the comment.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: variable extraction ignores CSS token boundaries
- confidence: sure

## Relaxing selectors changes quoted attribute values
- where: packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)
- scenario: A CSS teaching story styles `[data-selector=":hover"] { color: var(--ink); }` and renders a matching element. The scanner erases the literal `:hover` inside the attribute selector and queries for an empty attribute value, leaving the token marked unused.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: pseudo-selector replacement runs over quoted strings
- confidence: sure

## A hover branch inside a selector list can disappear from the usage scan
- where: packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)
- scenario: Use `.button:is(:hover, .selected) { color: var(--accent); }` with an ordinary unselected button. Removing `:hover` leaves a forgiving selector list that can only match the selected branch. The accent is marked unused for a button that reads it whenever hovered.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: stripping a state pseudo leaves an empty selector branch
- confidence: sure

## Nested CSS rewrites ampersands inside attribute values
- where: packages/forge/src/frame/cssVarUse.ts:106 (nestedSelector)
- scenario: In `.toolbar`, nest a rule `[aria-label="Save & Close"] { color: var(--ink); }`. Native CSS interprets it as a descendant match. The scanner treats the quoted ampersand as the parent selector and queries for a different label, so the ink token is marked unused.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: nesting substitution ignores selector token boundaries
- confidence: sure

## An isolated capture scrolls viewport-fixed content with the story
- where: packages/forge/src/frame/capture/capture.css:9 (capture box)
- scenario: Capture a scrolled isolated story with a `position: fixed; top: 0` toolbar. On screen the toolbar is fixed to the frame viewport as the document scrolls. Capture emulates document scroll by scrolling the host, whose paint containment establishes the fixed-position containing block. The toolbar scrolls with the host’s contents instead of staying at the top of the screenshot.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/capture/capture.css, packages/forge/src/frame/capture/CaptureView.tsx
- size: design
- cause: a paint-contained element substitutes for document scroll
- confidence: sure

## Capture can finish while smooth scroll is still in progress
- where: packages/forge/src/frame/capture/CaptureView.tsx:53 (scrollTo)
- scenario: Capture a story at a nonzero position in a scroller styled with `scroll-behavior: smooth`. Assigning the scroll offsets uses the scroller’s CSS behavior. Capture declares success on its second frame without waiting for the smooth scroll to reach the requested offset, so a shot can show an earlier patch.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/capture/CaptureView.tsx
- size: line
- cause: scroll restoration inherits smooth behavior
- confidence: sure

## A superseded capture waits for stale preparation before rejecting
- where: packages/forge/src/frame/capture/mountCapture.tsx:110 (mountCapture)
- scenario: Start a capture whose documented async `prepare` waits on a delayed resource. Then capture another story that loads and paints immediately. The first capture remains pending until its preparation settles, potentially indefinitely, even though the second has replaced it. Supersession only rejects requests that have already reached the paint wait.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/capture/mountCapture.tsx
- size: function
- cause: cancellation starts after preparation
- confidence: sure

## A synchronous channel can lose the shell’s initial render request
- where: packages/forge/src/frame/FrameController.tsx:56 (startFrame)
- scenario: A caller uses the public `Channel` interface to connect the shell and frame in memory with synchronous delivery. The shell responds to `ready` by immediately sending `init`. The frame subscribes only after it sends `ready`, so it misses the request and stays blank.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx
- size: function
- cause: handshake announced before receive handler registration
- confidence: sure

## A frame mounted into a same-origin iframe styles and scrolls the parent document
- where: packages/forge/src/frame/FrameController.tsx:63 (startFrame)
- scenario: Use the public `startFrame` with a container from a same-origin iframe, from code running in the parent. Appending adopts the story wrapper into the iframe, while the globals target and frame services use the parent’s `document`. Overrides and scroll requests affect the parent and token reports come from the wrong document.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx, packages/forge/src/frame/storySession.tsx
- size: function
- cause: ambient document used instead of container owner
- confidence: sure

## Head attribute changes leave workshop token values stale
- where: packages/forge/src/frame/cssVarsWatch.ts:63 (watchCssVars)
- scenario: A workshop stylesheet already loaded in the head switches its `media` attribute from `not all` to `all`, enabling a new value for a reported token. The head observer ignores attributes. No host mutation or resize is required, so the panel can retain the old value until another scan.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarsWatch.ts
- size: line
- cause: head observer omits attributes
- confidence: sure

## The usage scanner ignores CSS scope boundaries
- where: packages/forge/src/frame/cssVarUse.ts:149 (walk)
- scenario: A workshop has `@scope (.preview-a) { button { color: var(--preview-ink); } }` and a second preview with a button outside that scope. The scanner walks into the block as though the button rule applied globally and marks the ink used in the second preview.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: grouping traversal drops scope constraints
- confidence: sure

## Contrast rechecks treat unrelated pseudo-element backgrounds as covering the text
- where: packages/forge/src/frame/a11yContrast.ts:59 (hasPseudoBackdrop)
- scenario: A workshop overlay triggers an axe overlap recheck for text inside a card. The card also has an absolutely positioned decorative pseudo-element beside the text. The recheck compares only areas, so a large enough decoration wholly outside the text still produces an indeterminate contrast result instead of checking the text.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/a11yContrast.ts
- size: function
- cause: pseudo-element area substituted for overlap
- confidence: sure

## The token scanner misses CSS inside shadow-root components
- where: packages/forge/src/frame/cssVarUse.ts:194 (usedCssVars)
- scenario: Render a web component whose shadow stylesheet uses `color: var(--accent)` with a value inherited through its host. Both the document-wide name scan and story-usage scan skip the shadow stylesheet, so the panel either omits the accent or shows it as unused even though changing it changes the component.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarUse.ts, packages/forge/src/frame/cssVars.ts
- size: function
- cause: scanner only traverses the document’s light DOM and sheets
- confidence: sure

## An audit can send a result after its frame has stopped
- where: packages/forge/src/frame/FrameController.tsx:74 (startFrame)
- scenario: Request an audit and invoke the returned stop function while axe is still loading or auditing. The wrapper is removed and the subscription disposed, but the awaited audit still sends its outcome through the old channel, which a caller can keep open and reuse. A stopped frame should no longer publish results.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/FrameController.tsx
- size: function
- cause: asynchronous audit response ignores frame teardown
- confidence: sure

## Files read

packages/forge/src/frame/FrameController.tsx
packages/forge/src/frame/StoryHost.tsx
packages/forge/src/frame/a11y.ts
packages/forge/src/frame/a11yContrast.ts
packages/forge/src/frame/a11yHighlight.ts
packages/forge/src/frame/afterPaint.ts
packages/forge/src/frame/capture/CaptureView.tsx
packages/forge/src/frame/capture/capture.css
packages/forge/src/frame/capture/mountCapture.tsx
packages/forge/src/frame/cssVarUse.ts
packages/forge/src/frame/cssVars.ts
packages/forge/src/frame/cssVarsWatch.ts
packages/forge/src/frame/documentScroll.ts
packages/forge/src/frame/fault.ts
packages/forge/src/frame/frame.css
packages/forge/src/frame/frameDecorators.tsx
packages/forge/src/frame/frameServices.ts
packages/forge/src/frame/globalsTarget.ts
packages/forge/src/frame/index.ts
packages/forge/src/frame/index/Description.tsx
<!-- done: 22 findings, files read: 20 -->
