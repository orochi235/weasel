## Contrast recheck counts a rule as passing alongside its violations
- where: packages/forge/src/frame/a11y.ts:146 (recheckContrast)
- scenario: Axe flags failing contrast on one label and leaves another label over workshop chrome undecided. When the second label passes the recheck, Forge adds a passing rule even though the same rule still has a violation. The pass count should only include the rule once its remaining nodes all pass.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: any passing node promotes the whole rule
- confidence: sure

## Highlight boxes stay at old coordinates after layout changes
- where: packages/forge/src/frame/a11yHighlight.ts:114 (createA11yHighlighter)
- scenario: With an audit target highlighted, a story expands an accordion above the target without scrolling or resizing the window. The outline stays over its old location instead of following the target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: positioning only responds to window scroll and resize
- confidence: sure

## Transformed iframes misplace accessibility highlights
- where: packages/forge/src/frame/a11yHighlight.ts:54 (rectIn)
- scenario: An audited story embeds a same-origin iframe with transform: scale(.5). Highlighting a control inside it adds its unscaled offset and draws its unscaled dimensions over the parent page. The outline should fit the control as projected through the iframe.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame mapping uses translation alone
- confidence: sure

## Slow earlier capture requests can supersede later requests
- where: packages/forge/src/frame/capture/mountCapture.tsx:105 (mountCapture)
- scenario: Request an index capture whose graph is still loading and then a cached story capture. If the graph arrives during the story's two-frame wait, the index request replaces the newer story and rejects its promise as though a later request had arrived. Request order should determine which render supersedes the other.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render order assigned after asynchronous loading
- confidence: sure

## Isolated captures apply globals to a different element than the live frame
- where: packages/forge/src/frame/capture/CaptureView.tsx:97 (CaptureView)
- scenario: A documented applyGlobals callback sets target.root.dir based on the selected language, and the live isolated story portals a menu to document.body. The menu inherits the direction in the live frame but sits outside the capture's direction-bearing host. An isolated capture should apply globals to the document root as startFrame does.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: isolated captures reuse workshop host conditions
- confidence: sure

## Document variable scans skip tokens declared on body itself
- where: packages/forge/src/frame/cssVars.ts:50 (resolveValues)
- scenario: A story stylesheet sets body { --panel-tone: teal; background: var(--panel-tone); } and a child sets --panel-tone: orange. The panel reports orange even though body is the first element under the document root with a value and paints teal. The fallback scan should consider body before its descendants.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: descendant query excludes body
- confidence: sure

## CSS variable usage drops tokens read by animations
- where: packages/forge/src/frame/cssVarUse.ts:80 (walk)
- scenario: A story applies an animation whose keyframe uses transform: translateX(var(--travel)). The scanner finds --travel in the stylesheet but the usage walk drops the keyframe declaration, marking the animation's token unused. An animation used by the story should contribute its variable reads.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: keyframe declarations are excluded from reach analysis
- confidence: sure

## Pseudo-state stripping can exclude live variable uses in negative selectors
- where: packages/forge/src/frame/cssVarUse.ts:21 (reach)
- scenario: A story's stylesheet uses .swatch:not(.disabled:hover) { color: var(--accent); } on a disabled swatch at rest. The live declaration reads --accent, but scanning rewrites the selector to .swatch:not(.disabled) and marks the token unused. State handling should preserve the possibility of a match through negation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual removal ignores selector polarity
- confidence: sure

## An asynchronously loaded stylesheet leaves the variable report stale
- where: packages/forge/src/frame/cssVarsWatch.ts:53 (watchCssVars)
- scenario: A story adds a stylesheet link and its CSS arrives after the 100 ms mutation scan. The stylesheet's rules are missing at that scan, and loading them does not mutate the link. Until another mutation or resize, users never see the newly loaded tokens. The watcher should refresh when the sheet loads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet load completion is unobserved
- confidence: sure

## Isolated frame globals accumulate undo callbacks and can restore stale state
- where: packages/forge/src/frame/FrameController.tsx:69 (startFrame)
- scenario: A setup follows the documented onDispose contract by saving the previous root attribute, setting it for the current globals, and registering a restoration. Initialize with light, switch to dark, and stop. Both restorations run in registration order, so the root ends with light instead of its pre-frame value. Repeated global changes also retain all prior callbacks until stop.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: each application reuses the previous application’s cleanup scope
- confidence: sure

## A globals cleanup failure leaves the stopped frame mounted
- where: packages/forge/src/frame/FrameController.tsx:102 (startFrame)
- scenario: A setup registers an onDispose callback that throws while releasing its theme integration. Stopping the frame exits at globals disposal, leaving the frame wrapper, React root, and services active. The host should still release its owned resources.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: independent teardown steps share a fail-fast sequence
- confidence: sure

## Paint readiness uses the caller window’s animation frames
- where: packages/forge/src/frame/afterPaint.ts:29 (afterPaint)
- scenario: A parent document hosts a Forge element in a same-origin iframe and asks afterPaint to wait on that element. It waits for the iframe’s fonts but schedules on the parent window, which can run while the iframe has yet to render. The callback should wait for the host document’s rendering opportunity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: animation frame APIs come from the module realm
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

<!-- done: 13 findings, files read: 20 -->
