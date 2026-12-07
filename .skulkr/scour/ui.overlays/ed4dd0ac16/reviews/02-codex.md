## Toast duration settings accept zero and then ignore it
- where: packages/ui/src/kitSettings.ts:68 (uiKitSettingsSchema)
- scenario: Set the Toasts Duration preference to its allowed minimum of 0 ms and show a toast with no explicit timeout. It stays for the 8-second default and logs a development warning. Every value offered as a duration should have a defined effect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared zero-inclusive range conflicts with toast validation
- confidence: sure

## will-change: transform-origin falsely captures a fixed overlay
- where: packages/ui/src/overlays/blockFrame.ts:35 (holdsPositioned)
- scenario: Place a positioned portal host 150 px below the viewport top with will-change: transform-origin. The browser still positions the fixed overlay frame against the viewport, but containingBlock returns the host and targetInFrame writes its host-relative top of -150 px into viewport coordinates. The overlay then collides against an incorrectly positioned frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: substring matching on CSS property names
- confidence: sure

## A preserve-3d host is missed when locating a fixed frame's containing block
- where: packages/ui/src/overlays/blockFrame.ts:24 (holdsPositioned)
- scenario: Open a popover in a positioned theme host with transform-style: preserve-3d and a nonzero client origin in a browser where fixed offsetParent is null. The fixed frame is laid out relative to the host, but containingBlock returns the viewport, so targetInFrame writes viewport offsets into host coordinates and uses the wrong visible bounds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing transform-style containing-block trigger
- confidence: sure

## A nested overlay provider loses to an outer React Aria portal target
- where: packages/ui/src/overlays/portalHost.tsx:92 (useOverlayTarget)
- scenario: Inside an overlay rendered through useOverlayPortal().provide, mount a second OverlayPortalProvider for another themed container and render a bare Popover. The Popover uses the outer React Aria container before consulting the inner assignment, while overlays using useOverlayPortal directly use the inner container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: precedence ignores the inner Weasel provider
- confidence: sure

## Theme host lookup stays stale when the same ancestor changes its host attributes
- where: packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)
- scenario: Mount a closed tooltip with its anchor under an ordinary element, apply a scoped theme to that same element after mount, and then open the tooltip. The anchor and choosing flag are stable, so the tooltip retains the old portal target and inherits the wrong theme.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: memo keys omit changes to DOM ancestry and host attributes
- confidence: sure

## Measuring a button label consumes single-use iterable children
- where: packages/ui/src/nodeText.ts:8 (nodeText)
- scenario: Pass a generator yielding 'Save' as a Button's children. Button calls buttonFaceOf before rendering its label, which exhausts the generator through Array.from. The button then hands the exhausted generator to React and its label is empty.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: measurement iterates the same single-use children later passed to React
- confidence: sure

## A closed popover can leave a scrollport wider than its content
- where: packages/ui/src/overlays/overlayFrame.ts:133 (mountOverlayFrame)
- scenario: Open and close a popover inside an overflow-auto panel drawn with transform: scale(1.5), then shrink the panel from 400 to 200 CSS px. The absolutely positioned frame created for the popover keeps its old 400 px width in the DOM and creates horizontal overflow after the popover has gone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Popover/Popover.tsx, packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: cached frame stays mounted with stale geometry
- confidence: sure

## A static zoomed portal host skips coordinate conversion
- where: packages/ui/src/overlays/overlayFrame.ts:133 (mountOverlayFrame)
- scenario: Put a Popover in a static themed host with zoom: 2 and no positioned ancestors. The frame is skipped because the containing block is the root, and targetInBlockUnits also returns the original client coordinates because the root frame has scale 1. The popover's CSS offsets are still zoomed, placing it too far from the viewport origin.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/blockFrame.ts
- size: design
- cause: scale is inferred only from the containing block
- confidence: likely

## Overlay measurements drop scaling in a same-origin iframe
- where: packages/ui/src/overlays/blockFrame.ts:67 (blockFrame)
- scenario: From the parent window, portal a popover into a transformed host in a same-origin iframe. Its host is an HTMLElement of the iframe's realm, so blockFrame returns the unscaled viewport sentinel. The popover frame is sized and positioned in the wrong units.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: HTMLElement checks use the caller's realm
- confidence: sure

## An unrelated infinite animation prevents a tooltip from closing
- where: packages/ui/src/overlays/overlayAnimation.ts:40 (useAnimationEnd)
- scenario: Apply an infinite pulse animation to a tooltip's root with className and close it normally. The exit hook waits for every animation on that element, including the already running pulse, so its onEnd never runs and the tooltip remains mounted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit waits for preexisting animations whose finished promises never settle
- confidence: sure

## A toolbar mounted under a hidden ancestor loses its keyboard entry point
- where: packages/ui/src/isRendered.ts:5 (isRendered)
- scenario: In a browser with checkVisibility, mount a roving toolbar inside an ancestor that has display: none. All items receive tabIndex -1, because checkVisibility looks above the supplied toolbar boundary. Reveal the ancestor by changing its class without rerendering the toolbar. Its observer only watches inside the toolbar, so the toolbar remains absent from Tab order. The fallback deliberately keeps a stop across this sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native visibility check ignores the within boundary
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

<!-- done: 11 findings, files read: 13 -->
