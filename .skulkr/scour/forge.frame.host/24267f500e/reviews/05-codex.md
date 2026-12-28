## An audit replies after its frame is stopped
- where: packages/forge/src/frame/FrameController.tsx:74 (startFrame)
- scenario: Send an a11y request, then stop the frame while axe is loading or queued. Disposal removes the wrapper but the continuation still sends a result on the old channel. Stopping the frame should prevent its pending audit replies.
- evidence: read
- severity: low
- size: function
- cause: asynchronous reply has no lifecycle guard
- confidence: sure

## Highlights stay at the old location when a target moves without resizing
- where: packages/forge/src/frame/a11yHighlight.ts:153 (createA11yHighlighter)
- scenario: Highlight a button with a CSS transform transition. The initial class mutation schedules one measurement, and subsequent transform frames trigger neither mutations nor resize observations, so the outline stays near the start of the transition.
- evidence: read
- severity: medium
- size: function
- cause: position changes are tracked only through other events
- confidence: sure

## Highlights extend outside the iframe that clips the target
- where: packages/forge/src/frame/a11yHighlight.ts:57 (rectIn)
- scenario: Highlight a button half visible at the bottom of an embedded iframe. The outer-document overlay draws the full button rect, including the half extending over content below the iframe. The outline should follow the visible portion inside the iframe.
- evidence: read
- severity: medium
- size: function
- cause: frame coordinate conversion omits clipping
- confidence: sure

## An isolated frame resolves highlights outside the audited story
- where: packages/forge/src/frame/frameServices.ts:27 (startFrameServices)
- scenario: Mount a story with startFrame in a document that already has a matching button, then highlight an axe selector matching both buttons. The highlighter searches the whole document and takes the first match, although the audit only inspected the story wrapper.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx
- size: function
- cause: audited root is omitted when constructing the highlighter
- confidence: sure

## A quoted selector brace can mark an unused alias dependency as used
- where: packages/forge/src/frame/cssVarUse.ts:86 (blockOf)
- scenario: A matching rule such as `[aria-label="{"] { --unused-ink: var(--base-ink); }` starts extraction at the brace inside the selector. The first declaration now starts with selector residue and is treated as an ordinary property use, even when nothing reads the alias.
- evidence: read
- severity: low
- size: function
- cause: declaration block cut by first literal brace
- confidence: likely

## A descendant that uses a token on hover can be marked unused
- where: packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)
- scenario: Given a story in an outer `.theme` wrapper and `.theme :hover { color: var(--hover-ink); }`, the relaxed selector becomes `.theme`. It matches only the ancestor and therefore the color declaration is excluded from use, even though the story's descendants can all match during hover.
- evidence: read
- severity: medium
- size: function
- cause: deleting a state selector can delete its whole compound
- confidence: sure

## Text that merely spells out var() is reported as token use
- where: packages/forge/src/frame/cssVarUse.ts:12 (varRefs)
- scenario: A CSS demo renders `content: "var(--example)"` to explain token syntax. The inventory adds an editable token and marks it used even though the browser treats the contents as literal text.
- evidence: read
- severity: low
- size: function
- cause: reference matching ignores CSS string boundaries
- confidence: sure

## An override that introduces a token reference leaves the inventory stale
- where: packages/forge/src/frame/cssVarsWatch.ts:76 (watchCssVars.revise)
- scenario: Change a listed token's override to `var(--another-token)`, where the referenced token has no prior references. The override sheet mutations are ignored and revise reuses the old inventory and used flags. A later full scan surfaces the new reference, so the panel gives different answers with the same CSS.
- evidence: read
- severity: medium
- size: function
- cause: override refresh recalculates values without reference dependencies
- confidence: sure

## Capture replaces an explicitly cleared story state with its opening state
- where: packages/forge/src/frame/capture/CaptureView.tsx:67 (CapturedStory)
- scenario: A story opens with a selected item and calls setState(null) when the user clears it. The capture payload carries the current null. The capture substitutes the initial selected item, so the screenshot depicts a different state.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/payload.ts, packages/forge/src/shell/loupe/capturePayload.ts
- size: design
- cause: null represents both an explicit state and a missing snapshot
- confidence: sure

## A centered isolated story can put its leading edge beyond the scroll range
- where: packages/forge/src/frame/frame.css:13 (centered frame layout)
- scenario: An isolated centered story renders a fixed-width panel wider than its configured viewport, for example a 700px panel with flex shrinking disabled in a 400px frame. Centering places part of the panel at a negative horizontal position, out of reach by scrolling. The workshop scroller already uses safe centering for this case.
- evidence: read
- severity: medium
- size: line
- cause: unsafe centering of overflowing flex children
- confidence: sure

## A capture can stop before smooth scrolling reaches the requested offset
- where: packages/forge/src/frame/capture/CaptureView.tsx:53 (scrollTo)
- scenario: A story stylesheet applies smooth scrolling to its scroller or capture host. Capturing a viewport several hundred pixels down assigns scroll offsets on consecutive frames, then declares the view rendered while the browser is still animating toward them.
- evidence: read
- severity: medium
- size: line
- cause: offset setters honor CSS scroll behavior
- confidence: sure

## A lens copy can lose one scroll axis when the frame uses smooth scrolling
- where: packages/forge/src/frame/documentScroll.ts:33 (followDocumentScroll.stand)
- scenario: An isolated story sets `html { scroll-behavior: smooth }` and the shell asks its lens copy to follow a diagonal scroll. The horizontal setter starts a smooth scroll. The vertical setter requests another scroll using the still-current horizontal position and replaces the pending horizontal animation.
- evidence: read
- severity: medium
- size: line
- cause: independent axis setters start competing scroll animations
- confidence: sure

## A delayed globals write can restore the stylesheet after host teardown
- where: packages/forge/src/frame/globalsTarget.ts:29 (createGlobalsTarget.style)
- scenario: A setup resolves a theme asynchronously and writes through the target when it arrives, as delayed style writes are supported. Close the story before resolution. The stale callback creates a fresh stylesheet in the head after disposal, and a later host reusing that scope can inherit it.
- evidence: read
- severity: medium
- size: function
- cause: a disposed target can acquire resources again
- confidence: sure

## Token reports miss updates to the theme's adopted stylesheet
- where: packages/forge/src/frame/cssVarsWatch.ts:61 (watchCssVars)
- scenario: Regenerate an active theme through the theme package's adopted-sheet path, which uses replaceSync. With no story commit, viewport resize or DOM mutation, the story's computed tokens change while the current panel report stays unchanged.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/themeSheet.ts
- size: design
- cause: invalidation observes DOM writes but not constructed stylesheet updates
- confidence: sure

## The token scan skips styles inside a story's shadow tree
- where: packages/forge/src/frame/cssVars.ts:60 (cssVarNames)
- scenario: A story hosts a web component whose shadow stylesheet uses `color: var(--card-ink)`, with that variable set on the component host for theming. When this is the only use, the inventory never finds the reference. If the name is found elsewhere, the separate usage scan still cannot see the story's shadow rule.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarUse.ts
- size: design
- cause: stylesheet and selector traversal only cover the light DOM
- confidence: sure

## A graph load failure leaves the capture page without graph data on subsequent attempts
- where: packages/forge/src/frame/capture/mountCapture.tsx:100 (graphOf)
- scenario: The first index capture's dependency fetch rejects during a dev-server restart. The fallback renders the page without its graph, and every later capture on the same page reuses the promise resolved to null even after the server recovers.
- evidence: read
- severity: low
- size: function
- cause: graph fallback is cached as a successful load
- confidence: sure

## A scroll inside a shadow root leaves the accessibility outline behind
- where: packages/forge/src/frame/a11yHighlight.ts:155 (createA11yHighlighter)
- scenario: Highlight a target resolved through an open shadow root, then scroll an overflow container inside that root. Its scroll event does not cross the shadow boundary and the target has not been resized, so the outline remains at its previous viewport position.
- evidence: read
- severity: medium
- size: function
- cause: scroll listeners are installed only on windows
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
<!-- done: 17 findings, files read: 20 -->
