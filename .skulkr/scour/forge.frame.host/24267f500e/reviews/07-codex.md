## A synchronous channel loses the init sent in response to ready
- where: packages/forge/src/frame/FrameController.tsx:56 (startFrame)
- scenario: A host implements the exported Channel interface with an in-process callback pair and sends init inline when it receives ready. The frame has not registered channel.on, so the only init disappears and the story never renders. The channel contract allows synchronous delivery.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness announced before registration
- confidence: sure

## Isolated frames accumulate globals cleanup on each update
- where: packages/forge/src/frame/FrameController.tsx:70 (startFrame)
- scenario: A documented applyGlobals callback adds an event listener or subscribes for its current theme and puts the unsubscribe in onDispose. Change globals repeatedly in a live isolated frame. All previous subscriptions remain active and retain their old globals until the frame closes. The workshop host disposes the previous application on the same update.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/startIndex.tsx
- size: function
- cause: one globals target reused across applications
- confidence: sure

## A superseded capture stays pending while its story loads
- where: packages/forge/src/frame/capture/mountCapture.tsx:110 (mountCapture)
- scenario: Render A waits on its asynchronous prepare or an index's dependency graph. Render B is requested and paints before A's work resolves. A cannot report that it was superseded until its load completes, and remains pending indefinitely if that work never completes. A render that has already reached root.render is rejected immediately in the same sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: supersession callback installed only after loading
- confidence: sure

## Highlight stays behind when a shadow-root scroller moves
- where: packages/forge/src/frame/a11yHighlight.ts:158 (createA11yHighlighter)
- scenario: Highlight a finding inside an open web component's shadow root, then scroll an overflow panel inside that root. The panel's scroll event does not cross the shadow boundary, and scrolling changes neither the target's size nor its DOM. The outline stays at its old viewport coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observed only at window boundaries
- confidence: sure

## Offscreen findings draw outlines across the workshop UI
- where: packages/forge/src/frame/a11yHighlight.ts:84 (createA11yHighlighter)
- scenario: Select a finding in a long story and scroll its target past the edge of the trial's overflow panel. The outline is attached to document.body and uses the full unclipped viewport rect, so a hidden target can still draw a red box over another trial or the workshop chrome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target rect ignores clipping ancestors
- confidence: sure

## Uppercase inline VAR calls are absent from the variables panel
- where: packages/forge/src/frame/cssVarUse.ts:10 (varRefs)
- scenario: A story supplies the valid inline declaration color: VAR(--accent), for example in a React style object. The browser uses --accent, but both the discovery and usage scans read the raw style attribute and skip the uppercase function.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-sensitive function recognition
- confidence: sure

## Strings and comments create phantom CSS variable uses
- where: packages/forge/src/frame/cssVarUse.ts:10 (varRefs)
- scenario: A documentation story renders a CSS example via .example::before { content: "var(--accent)"; }, or explains a reference in an inline style comment. The Variables panel calls --accent used even though the browser displays literal text or ignores the comment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw regex does not distinguish CSS tokens from text
- confidence: sure

## Comments before inline custom properties turn definitions into uses
- where: packages/forge/src/frame/cssVarUse.ts:72 (readBlock)
- scenario: A rendered element has style="/* color alias */ --label: var(--accent);", with no declaration reading --label. In the raw inline block the custom property regex fails at the comment, so --accent is seeded as actively used even though the alias is never consumed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom declaration matcher skips whitespace only
- confidence: sure

## Resting-selector matching rewrites literal attribute values
- where: packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)
- scenario: A link styled by a[href="#example:focus"] { color: var(--accent); } matches the actual link in the trial. The usage scan queries a[href="#example"] after stripping :focus from inside the quoted URL, so --accent is marked unused.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state stripping applied inside quoted tokens
- confidence: sure

## In-place stylesheet attribute changes leave workshop variable reports stale
- where: packages/forge/src/frame/cssVarsWatch.ts:63 (watchCssVars)
- scenario: A style element in the head takes effect when its media attribute changes from print to all. For a workshop trial, the head observer watches text and child mutations only, and no load or resize event follows this change. The displayed computed values stay stale until a separate scan. In an isolated frame the document-element observer catches this change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: differing observer options for head and story
- confidence: sure

## Rejected override values can still be reported as applied
- where: packages/forge/src/frame/cssVars.ts:148 (createOverrides)
- scenario: Send a value the declaration writer drops, such as an empty string for an existing custom property override through vars.set. The declaration is absent and the computed value falls back, but has returns true and the variables report marks it overridden.
- evidence: read
- severity: low
- fix:
- size: function
- cause: requested values stand in for accepted declarations
- confidence: sure

## Oversize centered frame stories lose content before the scroll origin
- where: packages/forge/src/frame/frame.css:12 (centered frame layout)
- scenario: An isolated centered story contains a wide diagram or fixed-size panel wider than the frame and unable to shrink. Flex centering puts its leading edge at a negative offset, which normal left-to-right document scrolling cannot reach. The workshop layout uses safe centering for the same layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe overflow alignment
- confidence: sure

## A late globals stylesheet write recreates a disposed target
- where: packages/forge/src/frame/globalsTarget.ts:28 (createGlobalsTarget)
- scenario: An applyGlobals setup saves the provided target and writes CSS when its asynchronous theme import finishes, as the target's delayed-write support allows. Switch globals or close the trial before the import resolves. The old target's style call creates a new head element after disposal. For an in-place globals switch, its selector still matches the host and can override the current theme.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disposal leaves style writes enabled
- confidence: sure

## The audit queue retains the last audited story's DOM after teardown
- where: packages/forge/src/frame/a11y.ts:106 (runAxe)
- scenario: Audit a workshop trial containing violations and then close it. The module-level last keeps the fulfilled raw AxeResult, which contains the live node references requested via elementRef. Those references keep the detached story reachable until another audit replaces the queue tail.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: queue tail stores audit data rather than completion
- confidence: sure

## Contrast rechecks skip compositing on shadow hosts
- where: packages/forge/src/frame/a11yContrast.ts:67 (hasCompositing)
- scenario: Recheck initially undecided contrast for text inside an open shadow root on an element with opacity: .5, over a white page. The ancestor walk stops at the root-level shadow child and never sees the host's opacity. If the stack exposes the text's white backdrop, the retry can promote the original result to a pass based on uncomposited black text, although the visible gray text can fail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: light DOM ancestor walk stops at a shadow boundary
- confidence: likely

## Custom properties read inside shadow roots are omitted
- where: packages/forge/src/frame/cssVarUse.ts:195 (usedCssVars)
- scenario: A trial renders a web component with an open shadow root whose stylesheet reads an inherited --accent token for its label. The document scan never visits the shadow stylesheet or its elements. If nothing in the light DOM refers to the token, the panel omits it or marks it unreferenced even though overrides on the trial host visibly affect the label.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/cssVarsWatch.ts
- size: design
- cause: stylesheet and inline discovery stop at the document tree
- confidence: sure

## Captures can finish before the final scroll update is drawn
- where: packages/forge/src/frame/capture/CaptureView.tsx:110 (CaptureView)
- scenario: A virtualized story expands the scrollable extent after measuring its first rows. The first capture retry clamps, and the second retry finally reaches the requested offset. CaptureView declares readiness in the same frame callback that changes that offset. A story that updates its visible rows on the resulting scroll event can have its previous rows captured because that event and its render are still pending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness signaled in the last scroll-writing frame
- confidence: likely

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

<!-- done: 17 findings, files read: 20 -->
