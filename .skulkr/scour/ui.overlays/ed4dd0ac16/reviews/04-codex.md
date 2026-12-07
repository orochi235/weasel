## Toast duration preferences accept a value the toast queue rejects
- where: packages/ui/src/kitSettings.ts:68 (uiKitSettingsSchema)
- scenario: Set Duration to its offered minimum of 0 ms and create a toast without its own timeout. The queue warns and uses 8000 ms. The schema should offer only durations the queue can use.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared zero minimum for a strictly positive duration
- confidence: sure

## Extracting a label consumes single-use React children before they render
- where: packages/ui/src/nodeText.ts:8 (nodeText)
- scenario: Use a single-use iterable yielding `'Save'` as Button children. Its face calculation consumes the iterable with Array.from before the label slot renders those same children, so the button loses its visible label. Measuring the label needs to preserve the children for rendering.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: destructive traversal of a single-use iterable shared by measurement and rendering
- confidence: sure

## A will-change hint for transform-origin is mistaken for a containing block
- where: packages/ui/src/overlays/blockFrame.ts:35 (holdsPositioned)
- scenario: Put a fixed overlay frame under a positioned portal host offset from the viewport and give the host `will-change: transform-origin`. The browser still positions the frame against the viewport. The substring match tells the frame code to subtract the host's corner and use its clipping region instead, displacing the overlay or its placement boundary.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: substring matching of CSS property names
- confidence: sure

## A preserve-3d ancestor is missed as a fixed containing block
- where: packages/ui/src/overlays/blockFrame.ts:24 (holdsPositioned)
- scenario: Open a Popover in a positioned host with `transform-style: preserve-3d` partway down the page. The frame is fixed, and the browser positions it against the host. The containing-block lookup falls back to the viewport, so the frame starts at the host's corner and the placement boundary extends a viewport's height from there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing containing-block CSS property
- confidence: sure

## A fixed containing block across a shadow boundary is missed
- where: packages/ui/src/overlays/blockFrame.ts:56 (containingBlock)
- scenario: Open a Popover into a positioned div inside a shadow root whose host has a translated transform. The fixed frame is positioned by the browser against the transformed shadow host. The parentElement walk stops at the shadow root, so frame layout uses viewport coordinates and positions its collision boundary at the wrong screen origin.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: design
- cause: ancestor walks stop at a shadow root
- confidence: sure

## Overlay frame geometry loses scale in an iframe
- where: packages/ui/src/overlays/blockFrame.ts:67 (blockFrame)
- scenario: Render a Popover through a React portal into a same-origin iframe and mount its overlay under an iframe element with `transform: scale(0.5)`. The element fails the outer realm's HTMLElement test, so placement uses unit scale and zero origin. The browser then scales the resulting offsets again.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: DOM type checks use the JavaScript realm instead of the element's realm
- confidence: sure

## A zero-scale host produces invalid frame coordinates
- where: packages/ui/src/overlays/blockFrame.ts:81 (scaleOf)
- scenario: A popup opens while its containing panel starts a scale-in animation at `scale(0)`. Its offset size is positive and its client size is zero, so frame layout divides by zero and writes coordinates such as `NaNpx`. The placement needs usable coordinates or must wait for a measurable frame.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: degenerate scale accepted as an invertible mapping
- confidence: sure

## A positioned body bypasses the overlay frame
- where: packages/ui/src/overlays/overlayFrame.ts:131 (mountOverlayFrame)
- scenario: Give body a transform and portal a Popover into body or a static child. The body establishes the overlay's containing block, yet mountOverlayFrame returns null for both targets. Placement uses the raw viewport boundary and scaled containing-block dimensions, the coordinate mismatch the frame is meant to correct.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional exemption for the document body
- confidence: sure

## Overlay frames stay in the portal host after teardown
- where: packages/ui/src/overlays/overlayFrame.ts:135 (mountOverlayFrame)
- scenario: Mount a Tooltip in a positioned host and unmount the Tooltip while the host stays mounted. Frame creation appends a div and its boundary during render, and the callers never release them. The orphan stays in the host's DOM and can keep changing selectors such as `:last-child` after all overlay users are gone.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Popover/Popover.tsx, packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: render-time DOM insertion without lifecycle ownership
- confidence: sure

## Zoomed popover frames lose the popover stacking level
- where: packages/ui/src/overlays/overlayFrame.module.css:13 (.fixed)
- scenario: Place a default Popover in a positioned host with `zoom: 0.8` next to a positioned toolbar with z-index 1 in the same stacking context. The absolute frame has auto z-index and the popover can appear beneath the toolbar. At unit zoom the fixed frame supplies the popover stacking level.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stacking level scoped to fixed positioning
- confidence: likely

## Entry setup cancels the transition started by the entry styles
- where: packages/ui/src/overlays/overlayAnimation.ts:18 (useEnterAnimation)
- scenario: Style a tooltip to transition opacity when `data-entering` appears after placement becomes ready. The layout effect runs after React sets the attribute and cancels every CSS transition on the element, including the new opacity transition it should wait for.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pre-placement transitions and entry transitions are canceled together
- confidence: sure

## An unrelated looping animation prevents tooltip teardown
- where: packages/ui/src/overlays/overlayAnimation.ts:46 (useAnimationEnd)
- scenario: Give the tooltip root a persistent pulsing CSS animation and a finite exit fade, then close it. The promise for the pulse never settles while the tooltip is mounted, so the exit hook never releases the tooltip after its fade.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wait includes every current animation regardless of phase or finite duration
- confidence: sure

## Portal host selection stays stale when an ancestor becomes a theme host
- where: packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)
- scenario: Mount a Tooltip under an unthemed wrapper, then add `data-wzl-portal-host` to that same wrapper and open the tooltip. The hidden anchor is the same element, so the memo still resolves to the old destination and the overlay misses the new host's styles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached DOM ancestry and attributes keyed only by anchor identity
- confidence: sure

## The visibility check misses hidden controls in browsers with the original option name
- where: packages/ui/src/isRendered.ts:5 (isRendered)
- scenario: Use a roving toolbar in a Chromium-based WebView that supports checkVisibility and its original `checkVisibilityCSS` option. A button with `visibility: hidden` still has a layout box, and the WebView ignores the newer `visibilityProperty` option. Arrow navigation can select a hidden button and fail to move focus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: native fast path passes only the newer visibility option
- confidence: likely

## A bare Popover can ignore a nearer OverlayPortalProvider
- where: packages/ui/src/overlays/portalHost.tsx:91 (useOverlayTarget)
- scenario: Render a subtree inside an overlay whose useOverlayPortal provide supplies host A. Wrap a bare Popover in that subtree with OverlayPortalProvider container B. The hook returns the inherited React Aria target A even though the nearer weasel provider assigns B, so the popover renders outside its assigned host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited React Aria target wins before the nearer weasel assignment is considered
- confidence: sure

## Explicit body portals can escape the trigger's iframe
- where: packages/ui/src/overlays/portalHost.tsx:101 (theBody)
- scenario: Mount a Tooltip through a React portal into a same-origin iframe and give it `portalContainer={null}`. The provider targets the outer document's body. The tooltip is therefore absent from the iframe and its placement uses a trigger rect measured in a different viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: body fallback uses the ambient document instead of the anchor's owner document
- confidence: sure

## Files read

packages/ui/src/icons.table.ts
packages/ui/src/index.ts
packages/ui/src/isRendered.ts
packages/ui/src/kitSettings.ts
packages/ui/src/measureContext.ts
packages/ui/src/nativeProps.ts
packages/ui/src/nodeText.ts
packages/ui/src/optionKey.ts
packages/ui/src/overlays/blockFrame.ts
packages/ui/src/overlays/overlayAnimation.ts
packages/ui/src/overlays/overlayFrame.module.css
packages/ui/src/overlays/overlayFrame.ts
packages/ui/src/overlays/portalHost.tsx

<!-- done: 16 findings, files read: 13 -->
