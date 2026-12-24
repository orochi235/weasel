## A highlight can resolve a missing frame or shadow step in the outer document
- where: packages/forge/src/frame/a11yHighlight.ts:32 (resolveTarget)
- scenario: A story replaces an iframe with a placeholder carrying the same id after the audit. Selecting the old two-step target can highlight an unrelated outer element matching the inner selector. Resolution should stop when the required inner scope is missing.
- evidence: read
- severity: low
- size: line
- cause: scope retained after a missing boundary
- confidence: sure

## A slow older capture can supersede a newer request
- where: packages/forge/src/frame/capture/mountCapture.tsx:105 (mountCapture)
- scenario: Request an uncached story whose prepare is slow, then request a cached story while it loads. If the first request finishes loading while the newer view waits to paint, it rejects the newer request as superseded and renders the older story. Supersession should follow request order.
- evidence: read
- severity: medium
- size: function
- cause: supersession begins after asynchronous preparation
- confidence: sure

## Isolated capture applies globals to a different root from the live frame
- where: packages/forge/src/frame/capture/CaptureView.tsx:97 (CaptureView)
- scenario: A frame setup sets the color scheme or background on the documented globals target. The live isolated frame receives document.documentElement, while its capture receives the inner capture div. Root background and viewport scrollbars can therefore render differently in the screenshot. An explicit cssVarsScope of :root also loses its document-root declaration in capture.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/hostConditions.ts
- size: function
- cause: workshop host conditions reused for isolated capture
- confidence: sure

## Variable values declared directly on body disappear when body is empty
- where: packages/forge/src/frame/cssVars.ts:50 (resolveValues)
- scenario: Scan a document with a body rule setting --surface and using it as the body's background while the body has no children. The report finds the reference but returns an empty value because the fallback searches body descendants and skips body itself.
- evidence: read
- severity: low
- size: line
- cause: fallback excludes its starting element
- confidence: sure

## Variable dependencies after a semicolon in a CSS function are lost
- where: packages/forge/src/frame/cssVarUse.ts:32 (readBlock)
- scenario: Chrome outside the story defines an inherited --icon using image-set(url("data:image/svg+xml;utf8,...") 1x, var(--icon-hi) 2x), and the story uses var(--icon). The definition is truncated at the data URL's semicolon and --icon-hi is never traced as used.
- evidence: read
- severity: low
- size: function
- cause: declarations split without CSS token context
- confidence: sure

## Globals undo callbacks can restore the previous theme instead of the original state
- where: packages/forge/src/frame/globalsTarget.ts:37 (createGlobalsTarget)
- scenario: A documented applyGlobals callback saves the target's current theme attribute before changing it and registers a restoration. An isolated frame applies light and then dark on the same target. Teardown restores the original attribute first and then restores light, leaving the frame modified.
- evidence: read
- severity: medium
- size: line
- cause: restorations run in registration order
- confidence: sure

## A highlight stays at the old position when story layout changes
- where: packages/forge/src/frame/a11yHighlight.ts:115 (createA11yHighlighter)
- scenario: Highlight a button and expand a section above it through a story control. The button moves without a scroll or window resize, leaving the outline at the previous location. The outline should follow the named element during story updates.
- evidence: read
- severity: medium
- size: function
- cause: placement only updates on scroll and window resize
- confidence: sure

## The variables panel can miss styles from a newly loaded stylesheet
- where: packages/forge/src/frame/cssVarsWatch.ts:48 (watchCssVars)
- scenario: A story appends a same-origin stylesheet link that takes longer than the 100 ms settle delay to load. The insertion scan runs before the sheet is available and completing the load causes neither a DOM mutation nor a window resize. The panel stays stale until another scan trigger.
- evidence: read
- severity: medium
- size: function
- cause: stylesheet load completion is not observed
- confidence: sure

## Transformed iframes produce misplaced accessibility outlines
- where: packages/forge/src/frame/a11yHighlight.ts:55 (rectIn)
- scenario: Audit text inside a same-origin iframe shown at transform: scale(.75). The frame's bounding box uses transformed coordinates, but the inner rect's offset and size are used at full scale. The displayed outline misses the text.
- evidence: read
- severity: low
- size: function
- cause: iframe coordinates translated without applying its transform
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

<!-- done: 9 findings, files read: 20 -->
