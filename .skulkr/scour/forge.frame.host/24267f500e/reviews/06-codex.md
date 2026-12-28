## A synchronous channel can deliver init before the frame starts listening
- where: packages/forge/src/frame/FrameController.tsx:56 (startFrame)
- scenario: A local Channel implementation answers ready inline with init. The frame registers its handler after sending ready, so the story stays blank until another init arrives.
- evidence: read
- severity: low
- size: function
- cause: readiness sent before subscription
- confidence: sure

## Starting a frame in an iframe container styles and reports the parent document
- where: packages/forge/src/frame/FrameController.tsx:63 (startFrame)
- scenario: A caller imports startFrame in the parent and passes a container from a same-origin iframe. The story mounts in the iframe, while globals, overrides, highlights, and scroll services operate on the parent's document.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/storySession.tsx
- size: function
- cause: ambient document used in place of container.ownerDocument
- confidence: sure

## Whole-page audits skip the bypass rule
- where: packages/forge/src/frame/a11y.ts:104 (runAxe)
- scenario: An isolated story or index page is audited in page mode. Forge still gives axe an element context, which skips bypass, as the runAxe test explicitly demonstrates. A full-document audit should check bypass when applicable.
- evidence: read
- severity: low
- size: function
- cause: page mode changes the rule exclusions only
- confidence: sure

## The audit queue retains the latest raw axe result and its element references
- where: packages/forge/src/frame/a11y.ts:106 (runAxe)
- scenario: Audit a workshop story, then close the story and leave the workshop open without auditing again. The module-level last promise still fulfills with the raw result, including element references from the now-detached story. The queue only needs a settlement signal after the result is consumed.
- evidence: read
- severity: low
- size: line
- cause: queue tail stores the full audit result
- confidence: sure

## Highlight boxes stay at the old position during transform animations
- where: packages/forge/src/frame/a11yHighlight.ts:150 (createA11yHighlighter)
- scenario: Highlight a story element that moves via CSS transform keyframes with a fixed layout box. Its painted rect moves without resizing, scrolling, or changing the DOM, so the outline stays where it was when placed.
- evidence: read
- severity: low
- size: function
- cause: no position updates for animated movement
- confidence: sure

## A transformed body offsets highlights from the elements they outline
- where: packages/forge/src/frame/a11yHighlight.ts:129 (createA11yHighlighter)
- scenario: An isolated frame's setup applies a transform to body. Fixed-position highlight boxes then use body's containing block, but placement writes viewport coordinates from getBoundingClientRect. The outline is offset or scaled again.
- evidence: read
- severity: low
- size: function
- cause: viewport coordinates written into a transformed containing block
- confidence: sure

## Capturing an explicitly cleared state restores the opening state
- where: packages/forge/src/frame/capture/CaptureView.tsx:66 (CapturedStory)
- scenario: A stateful story starts with a non-null selection and its user clears that selection with setState(null). The payload carries null, so capture calls openingState and shows the original selection again.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/vite/capture/payload.ts
- size: design
- cause: null represents both current state and missing state
- confidence: sure

## Isolated captures change the positioning context of viewport-fixed UI
- where: packages/forge/src/frame/capture/capture.css:9 (capture box rule)
- scenario: Capture a scrolled isolated story with a fixed toolbar inside the frame wrapper. On screen the toolbar stays fixed to the frame viewport. Paint and size containment make the capture box a containing block for it, and scrolling that box moves the toolbar along with the story.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/capture/CaptureView.tsx
- size: design
- cause: a contained element substitutes for the isolated document viewport
- confidence: likely

## A failed graph load suppresses graph data for all later index renders on the capture page
- where: packages/forge/src/frame/capture/mountCapture.tsx:101 (graphOf)
- scenario: Call render twice for index pages on one mounted capture page. The first dependency request rejects transiently. graph caches the fulfilled null fallback, so the second render omits dependencies and history even when the provider could now return them.
- evidence: read
- severity: low
- size: function
- cause: failure fallback cached as successful graph load
- confidence: sure

## CSS variable usage misses inherited declarations on story ancestors
- where: packages/forge/src/frame/cssVarUse.ts:162 (readReached)
- scenario: A workshop story inherits color from a surrounding theme element with color: var(--ink). The value colors text inside the story, but an ancestor-only match collects definitions and skips the color reference, so the vars panel marks --ink unused.
- evidence: read
- severity: medium
- size: design
- cause: no inherited-property usage from ancestors
- confidence: sure

## A standalone dynamic pseudo-class loses its selector subject
- where: packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)
- scenario: Another component defines .menu > :focus-visible { outline-color: var(--focus-ring) }. Removing the pseudo-class leaves .menu >, which querySelector rejects. The catch marks the rule as reaching every story, including stories with no menu.
- evidence: read
- severity: medium
- size: function
- cause: selector relaxation deletes an entire compound
- confidence: sure

## Nested selectors replace ampersands inside attribute values
- where: packages/forge/src/frame/cssVarUse.ts:106 (nestedSelector)
- scenario: A nested rule under .toolbar uses [aria-label="Save & close"] { color: var(--toolbar-ink) }. The browser scopes it below .toolbar. The scanner replaces the literal ampersand inside the label, so the real button no longer matches and the token is marked unused.
- evidence: read
- severity: low
- size: function
- cause: textual replacement ignores selector token boundaries
- confidence: sure

## CSS variable scanning reports reads from quoted strings
- where: packages/forge/src/frame/cssVarUse.ts:12 (varRefs)
- scenario: A story demonstrating design tokens has content: "var(--accent)" in a pseudo-element. Its text shows that literal spelling, while the scanner lists --accent as referenced and used even if no declaration reads it.
- evidence: read
- severity: low
- size: function
- cause: regular expression searches string contents
- confidence: sure

## Shadow-root stylesheet references are missing from the vars report
- where: packages/forge/src/frame/cssVarUse.ts:194 (usedCssVars)
- scenario: A story mounts a web component whose shadow stylesheet uses color: var(--component-ink) with a token supplied by the outer theme. Neither the usage scanner nor the names scan enters the component's shadow root, so the panel omits the property or labels the theme token unused.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/cssVarsWatch.ts
- size: design
- cause: document-only stylesheet and element traversal
- confidence: sure

## Scoped overrides can display the value they were intended to replace
- where: packages/forge/src/frame/cssVars.ts:73 (resolveValues)
- scenario: A theme declares --ink on :root, and a frame config sets cssVarsScope to .theme because the story's theme wrapper redeclares it. The panel can mark --ink overridden even while reporting the original :root value. Descendants are queried only for names missing at the root.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/frameServices.ts, packages/forge/src/frame/cssVarsWatch.ts
- size: design
- cause: override declaration scope is absent from value resolution
- confidence: sure

## The vars watch misses stylesheet attribute changes in workshop mode
- where: packages/forge/src/frame/cssVarsWatch.ts:63 (watchCssVars)
- scenario: A workshop host uses a stylesheet link already present in head. Changing its media attribute makes different token values apply without mutating the host, changing viewport size, or requiring another load. The separate head observer ignores attributes, leaving the previous report in place.
- evidence: read
- severity: medium
- size: line
- cause: attribute observation omitted for head
- confidence: sure

## Changing an override to a var() alias leaves its dependency out of the usage report
- where: packages/forge/src/frame/cssVarsWatch.ts:74 (watchCssVars.revise)
- scenario: A user overrides a used --ink with var(--accent). The story changes color, but the watch suppresses the override stylesheet mutation and revise only re-resolves existing rows. --accent remains absent or marked unused until a separate scan.
- evidence: read
- severity: medium
- size: function
- cause: overrides can change references while revise preserves the reference graph
- confidence: sure

## Wide centered stories lose an edge in the isolated frame
- where: packages/forge/src/frame/frame.css:13 (.fg-frame--centered)
- scenario: Open an isolated centered story with a 600px minimum-width demo in a 400px frame. Center justification puts 100px of the demo before the scroll origin in left-to-right layout, beyond the reach of horizontal scrolling. The workshop's centered scroller uses safe center and preserves the whole demo.
- evidence: read
- severity: medium
- size: line
- cause: unsafe alignment of overflowing content
- confidence: sure

## Disposed globals targets can recreate their stylesheet
- where: packages/forge/src/frame/globalsTarget.ts:29 (createGlobalsTarget)
- scenario: applyGlobals starts an asynchronous font or theme load and calls target.style when it finishes, as the target's API permits after applyGlobals returns. Close the frame before that completion. dispose removes the old stylesheet, but the late call appends a new one to head with no live owner to remove it.
- evidence: read
- severity: medium
- size: function
- cause: target remains writable after disposal
- confidence: sure

## A report callback failure prevents registered globals cleanup
- where: packages/forge/src/frame/globalsTarget.ts:45 (createGlobalsTarget.dispose)
- scenario: A target has both a stylesheet and an onDispose undo for a root attribute. Its onStyled callback throws during removal. Disposal exits before it drains the undo list, so the attribute remains set.
- evidence: read
- severity: low
- size: function
- cause: stylesheet notification runs outside teardown error handling
- confidence: sure

## A late descendant resize can leave a frame copy above its requested scroll position
- where: packages/forge/src/frame/documentScroll.ts:40 (followDocumentScroll.apply)
- scenario: A fullscreen story lets an image overflow a fixed-height wrapper and the copy receives a scroll request before the image decodes. The initial request clamps. The image's intrinsic size later expands the document's scrollable extent without changing a DOM attribute or resizing the html, body, or head boxes watched by watchContent, so the copy stays at the clamped position.
- evidence: read
- severity: medium
- size: function
- cause: scroll extent can grow without a watched layout box changing size
- confidence: likely

## A finding inside a scrolled iframe can outline content outside the iframe
- where: packages/forge/src/frame/a11yHighlight.ts:57 (rectIn)
- scenario: Highlight a finding inside a nested iframe and scroll the nested document until the element is above its viewport. getBoundingClientRect still supplies its full rect, and rectIn translates it into the outer document without clipping, so the outline appears over unrelated story content above the iframe.
- evidence: read
- severity: low
- size: function
- cause: iframe viewport clips are omitted from rectangle mapping
- confidence: sure

## The contrast recheck overlooks fixed-position pseudo-element backgrounds
- where: packages/forge/src/frame/a11yContrast.ts:47 (pseudoArea)
- scenario: An audited story has a fixed ::before backdrop painted over a solid background and behind its text. If axe defers the node for the surrounding workshop chrome, the recheck only detects absolute-position pseudo boxes and can decide the text against the solid background even though the fixed backdrop changes the actual contrast.
- evidence: read
- severity: medium
- size: function
- cause: backdrop recognition only accepts absolute positioning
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

<!-- done: 23 findings, files read: 20 -->
