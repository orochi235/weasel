## Reading a one-shot iterable label consumes it before React renders it
- where: packages/ui/src/nodeText.ts:8 (nodeText)
- scenario: A button receives an iterable wrapper whose iterator reads a one-shot stream yielding "Save". Button calls buttonFaceOf during render, which drains the iterator through nodeText, then passes the exhausted children to its label slot. The button can render with no label even though the measurement pass read "Save".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: destructive iteration during text measurement
- confidence: sure

## Text measurement drops labels rendered by child components
- where: packages/ui/src/nodeText.ts:7 (nodeText)
- scenario: A caller uses a text-only translation component such as <FormattedMessage id="save" /> as a Button label in a measured bar. The element has no children prop, so nodeText returns an empty string even though React renders the translation. The bar measures the button without its label width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: element children are used as rendered text
- confidence: sure

## A transform-origin hint is mistaken for a fixed containing block
- where: packages/ui/src/overlays/blockFrame.ts:35 (holdsPositioned)
- scenario: A themed host offset from the viewport origin uses position: relative and will-change: transform-origin. The overlay frame is fixed to the viewport by the browser, but containingBlock treats the host as its containing block. The frame's viewport measurements and rendered origin then diverge by the host offset.
- evidence: read
- severity: low
- size: line
- cause: substring matching on will-change identifiers
- confidence: sure

## Overlay coordinates lose their scale inside an iframe
- where: packages/ui/src/overlays/blockFrame.ts:67 (blockFrame)
- scenario: A parent-window React app portals UI into a same-origin iframe and opens an overlay in a scaled, positioned host there. The iframe's HTML element fails the parent window's HTMLElement check, so blockFrame returns origin zero and scale one. Placement uses viewport pixels instead of the host's local pixels.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: realm-dependent DOM instance checks
- confidence: sure

## Tooltip exit can wait forever on a decorative animation
- where: packages/ui/src/overlays/overlayAnimation.ts:40 (useAnimationEnd)
- scenario: A custom tooltip class has a looping pulse animation on the tooltip element. On close, getAnimations includes the pulse, whose finished promise stays pending. useExitAnimation keeps returning true and the tooltip stays mounted after its finite exit animation finishes.
- evidence: read
- severity: medium
- size: function
- cause: waiting on all animations including infinite ones
- confidence: sure

## Positioned body hosts bypass the viewport placement correction
- where: packages/ui/src/overlays/overlayFrame.ts:131 (mountOverlayFrame)
- scenario: A page sets body { position: relative; margin: 24px } and uses portalContainer={null} for a popover. Body is the browser's containing block for the absolute overlay, yet the frame code skips it and the unscaled target fallback leaves its rect unchanged. React Aria still gets the positioned-container geometry that the frame exists to correct.
- evidence: read
- severity: medium
- size: function
- cause: unconditional body exemption
- confidence: likely

## Zoom on a static portal host is omitted from placement
- where: packages/ui/src/overlays/overlayFrame.ts:133 (mountOverlayFrame)
- scenario: A themed static div with zoom: 2 is the portal host, with no positioned ancestor. The root answer from blockForChildOf suppresses the frame, and the fallback blockFrame treats the root as scale one. The browser still doubles CSS lengths on the portal descendants, so placement and gap calculations use the wrong scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/blockFrame.ts
- size: design
- cause: scale inferred only from the containing block
- confidence: sure

## Overlay frames can leave stale scrollable overflow after unmount
- where: packages/ui/src/overlays/overlayFrame.ts:135 (mountOverlayFrame)
- scenario: Open a popover in a scaled scroll container, then unmount the popover and resize the scroll container smaller. The absolute frame stays attached with its last inline viewport dimensions. With no overlay left to run targetInFrame, the empty frame can extend the container's scroll range.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Popover/Popover.tsx, packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: shared DOM frame has no release lifecycle
- confidence: sure

## A bare Popover ignores an inner OverlayPortalProvider inside another overlay
- where: packages/ui/src/overlays/portalHost.tsx:92 (useOverlayTarget)
- scenario: An outer weasel overlay provides its React Aria portal target. Inside it, mount an OverlayPortalProvider with a different container and a bare Popover. useOverlayPortal resolves the inner assignment, but useOverlayTarget returns the outer React Aria target first. The Popover mounts outside the container assigned to its subtree.
- evidence: read
- severity: medium
- size: function
- cause: inherited React Aria target overrides the nearest assignment
- confidence: sure

## Portal host changes on the same DOM tree are ignored
- where: packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)
- scenario: Render a closed Tooltip inside an existing div, then add data-wzl-portal-host to that div and open the tooltip. The anchor and choosing flag are unchanged, so the memo still holds the old host and the tooltip misses the new styling root.
- evidence: read
- severity: medium
- size: function
- cause: ancestry lookup cached only by anchor identity
- confidence: sure

## The visibility fallback includes controls hidden by content-visibility
- where: packages/ui/src/isRendered.ts:10 (isRendered)
- scenario: In a browser without checkVisibility, set content-visibility: hidden on a section containing buttons. The section remains laid out, but the browser skips its contents. The fallback sees ordinary display values and includes the buttons in createDomFocusScope's tab order.
- evidence: read
- severity: low
- size: line
- cause: ancestor fallback checks display alone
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

