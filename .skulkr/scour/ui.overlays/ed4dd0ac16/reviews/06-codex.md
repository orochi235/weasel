## Button label measurement consumes generators inside host elements
- where: packages/ui/src/nodeText.ts:33 (reusableNode)
- scenario: Pass a Button with a span whose children are a generator yielding "Save" → reusableNode leaves the span and generator intact, nodeText consumes the generator during label extraction, and React receives an exhausted generator instead of rendering Save.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: iterable normalization stops at element boundaries
- confidence: likely

## Measuring a headless button spends its generator before drawing
- where: packages/ui/src/nodeText.ts:33 (reusableNode)
- scenario: Give domButton state a generator yielding "Save" as its children and measure then draw that state → measure materializes a local array, but draw still receives the original exhausted generator and produces an empty label.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: normalized children are discarded between measurement and draw
- confidence: sure

## Image-map visibility follows the first matching image even when it is hidden
- where: packages/ui/src/isRendered.ts:44 (imageOfArea)
- scenario: Reuse a map for two responsive images with the same usemap, with the first hidden by display:none and the second visible → isRendered returns false for the area's link, so the DOM focus scope drops a link still present on the visible image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first association wins before checking visibility
- confidence: sure

## The repeat interval preference offers a zero-delay stepper loop
- where: packages/ui/src/kitSettings.ts:46 (uiKitSettingsSchema)
- scenario: Set Repeat interval to its offered minimum of 0 and hold an unbounded number field's stepper → after the initial delay it schedules each step with zero requested delay, so the value changes at browser timer speed instead of a usable repeat cadence.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repeat interval inherits the zero minimum for delays
- confidence: sure

## Child zoom incorrectly scales the containing block's border and scroll correction
- where: packages/ui/src/overlays/blockFrame.ts:57 (blockFrame)
- scenario: Put an overlay frame at effective zoom 2 inside an otherwise unscaled positioned block with a 20px border → clientToBlock maps the padding edge at client offset 20 to CSS offset -10 instead of 0. The border stays 20 client px while the child's own positional offsets are doubled. Scroll offsets exhibit the same mismatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inset stays in block units after scale changes to child units
- confidence: sure

## Reflected containing blocks place overlays on the wrong side
- where: packages/ui/src/overlays/blockFrame.ts:63 (drawnFrame)
- scenario: Open a menu portalled inside a positioned container with transform:scaleX(-1) → the bounding box has its ordinary positive width and scaleOf returns 1, so a client point to the right of the visual left edge is written as a positive left offset from that edge. In the rendered container, left:0 starts at its visual right edge and increasing left moves leftward.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: design
- cause: axis direction and transformed origin lost in bounding rectangle
- confidence: sure

## An iframe tooltip can leave pre-placement transitions running
- where: packages/ui/src/overlays/overlayAnimation.ts:21 (useEnterAnimation)
- scenario: Render a tooltip in a same-origin iframe from a parent React tree and give it a transition that starts before placement → the transition is an instance of the iframe's CSSTransition, so the parent realm's instanceof test skips cancellation and the tooltip can animate from its unplaced position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transition constructor taken from the wrong realm
- confidence: sure

## Files read
packages/ui/src/icons.table.ts
packages/ui/src/idTokenFor.ts
packages/ui/src/index.ts
packages/ui/src/inertWhen.ts
packages/ui/src/isHtmlElement.ts
packages/ui/src/isRendered.ts
packages/ui/src/kitSettings.ts
packages/ui/src/measureContext.ts
packages/ui/src/nativeProps.ts
packages/ui/src/nodeText.ts
packages/ui/src/optionKey.ts
packages/ui/src/overlays/blockFrame.ts
packages/ui/src/overlays/overlayAnimation.ts
packages/ui/src/overlays/overlayFrame.module.css
<!-- done: 7 findings, files read: 14 -->
