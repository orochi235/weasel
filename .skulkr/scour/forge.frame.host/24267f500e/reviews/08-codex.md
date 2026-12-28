## Deferred globals styling can recreate a sheet after its host is disposed
- where: packages/forge/src/frame/globalsTarget.ts:29 (createGlobalsTarget)
- scenario: A setup defers `target.style` until a font or theme import finishes, which the target explicitly supports. The user leaves the story before that work finishes. Disposal clears the existing sheet, but the delayed call appends a new one that has no owner to remove it.
- evidence: read
- severity: medium
- size: function
- cause: target writes remain enabled after disposal
- confidence: sure

## A highlight inside a shadow root stays at its old position after an internal layout change
- where: packages/forge/src/frame/a11yHighlight.ts:153 (createA11yHighlighter)
- scenario: Highlight a button in a web component, then expand a sibling above it inside the same shadow root with the button and the document body retaining their sizes. The document mutation observer cannot see into the shadow root and neither resize observer sees a size change. The outline stays at the old position until some other observed event.
- evidence: read
- severity: low
- size: function
- cause: shadow roots are missing from mutation observation
- confidence: sure

## Isolated captures scroll fixed-position UI out of the shot
- where: packages/forge/src/frame/capture/capture.css:9 (capture box)
- scenario: Capture an isolated story with a viewport-fixed toolbar after scrolling down its long page. The live iframe scrolls its document while the toolbar stays at the viewport edge. Capture scrolls the box itself and paint containment makes that box the fixed toolbar's containing block, so the toolbar scrolls with its contents.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/capture/CaptureView.tsx
- size: design
- cause: element scrolling substitutes for document scrolling inside a fixed-position containing block
- confidence: sure

## The contrast recheck counts paint outside the background's clip
- where: packages/forge/src/frame/a11yContrast.ts:142 (judgeContrast)
- scenario: Recheck light text inside a padded story element whose dark background uses `background-clip: content-box`, with an absolutely positioned label in the padding over a light page. When surrounding chrome makes axe defer, the retry treats the entire element's bounding box as dark and can pass the label. The dark background does not paint behind the label.
- evidence: read
- severity: medium
- size: function
- cause: coverage uses the border rectangle without accounting for background clipping
- confidence: likely

## An outline stays behind when a CSS animation moves its target
- where: packages/forge/src/frame/a11yHighlight.ts:140 (createA11yHighlighter)
- scenario: Highlight a button during a CSS transform transition. The initial class mutation schedules one placement, then the transition continues changing the button's visual position without DOM mutations or changes to its observed layout size. The outline stops following before the button finishes moving.
- evidence: read
- severity: low
- size: function
- cause: placement updates have no source for compositor-driven movement
- confidence: sure

## CSS variable references inside quoted text are reported as used tokens
- where: packages/forge/src/frame/cssVarUse.ts:10 (varRefs)
- scenario: A story uses `::before { content: "Use var(--accent) here"; }` to display a CSS example. The inspector lists `--accent` and marks it used even though the browser renders the text literally and never reads that property.
- evidence: read
- severity: low
- size: function
- cause: reference detection matches raw strings without tokenizing them
- confidence: sure

## Hover relaxation loses tokens used by a descendant of a hovered ancestor
- where: packages/forge/src/frame/cssVarUse.ts:46 (possibleSelector)
- scenario: A scoped story is mounted beneath `.toolbar` and has a `.label` inside it. The rule `.toolbar :hover { color: var(--highlight); }` applies when that label is hovered. Removing the whole hover compound leaves `.toolbar`, which only matches above the story, so the inspector omits the token from used variables even when the label is hovered.
- evidence: read
- severity: medium
- size: function
- cause: removal of the sole simple selector deletes the descendant compound
- confidence: sure

## Changing a variable override can leave its newly referenced token out of the report
- where: packages/forge/src/frame/cssVarsWatch.ts:72 (revise)
- scenario: A story uses `--accent` and the inspector sets it to `var(--brand)`, where `--brand` is defined but had no previous references and is outside the built-in token list. Revision recomputes the old entries, and the override sheet's mutations are filtered. The new dependency is absent until an unrelated full scan.
- evidence: read
- severity: medium
- size: function
- cause: the override fast path reuses stale dependency and reference sets
- confidence: sure

## Continuous document mutations can indefinitely defer a variable refresh
- where: packages/forge/src/frame/cssVarsWatch.ts:52 (watchCssVars)
- scenario: An isolated story animates an inline transform every frame. A theme stylesheet then loads or the viewport resizes and changes a reported token. Every inline style mutation resets the 100 ms timer, so the inspector keeps the old value for the entire time the animation runs unless the shell sends another input.
- evidence: read
- severity: medium
- size: function
- cause: trailing debounce has no maximum wait
- confidence: sure

## A matching stylesheet inside a shadow root is missing from the CSS variable report
- where: packages/forge/src/frame/cssVarUse.ts:193 (usedCssVars)
- scenario: A story renders a web component whose shadow stylesheet colors its label with `var(--accent)`, with the token inherited from the story host. The component renders in the right color but neither the scan for references nor the scan for use sees the shadow stylesheet. The inspector omits the token or lists it as unused.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/cssVarsWatch.ts
- size: design
- cause: stylesheet and node traversal stop at the document's shadow boundaries
- confidence: sure

## The isolated inspector reads a root token even when the override targets a themed wrapper
- where: packages/forge/src/frame/frameServices.ts:22 (startFrameServices)
- scenario: A frame defines `--accent: red` on `:root` and `--accent: green` on its story's theme wrapper. The setup specifies that wrapper as `cssVarsScope`. Editing the token to blue turns the story blue, but the next frame report still says red because resolution stops at the document root's value.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/cssVarsWatch.ts
- size: design
- cause: override scope and report value scope are resolved independently
- confidence: sure

## System preference changes leave isolated CSS variable values stale
- where: packages/forge/src/frame/cssVarsWatch.ts:71 (watchCssVars)
- scenario: A story defines a token in a `prefers-color-scheme` media query. With the inspector open, the user changes the OS appearance while the window size and DOM stay the same. The visible story uses the new token value, but the watcher receives neither a mutation nor a resize, so the report retains the old value.
- evidence: read
- severity: medium
- size: function
- cause: media changes are observed only through viewport resize
- confidence: sure

## Frame services target the wrong document for an iframe container supplied by its parent
- where: packages/forge/src/frame/FrameController.tsx:63 (startFrame)
- scenario: A caller imports the public frame entry and passes a same-origin iframe's body as the container. The story wrapper is adopted into the iframe when appended, but globals and overrides style the caller's document and scroll commands move that document instead of the rendered story's.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/storySession.tsx
- size: function
- cause: frame services use the ambient document instead of the container's owner document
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

<!-- done: 13 findings, files read: 20 -->
