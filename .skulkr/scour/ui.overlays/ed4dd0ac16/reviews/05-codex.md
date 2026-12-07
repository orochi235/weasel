## Labels rendered by child components measure as empty
- where: packages/ui/src/nodeText.ts:7 (nodeText)
- scenario: Pass `<SaveLabel />` as a button label, where SaveLabel returns the word “Save”. The DOM draws “Save”, but domButton.measure reads the element's absent props.children as empty and reserves no width for the word.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx, packages/ui/src/components/ItemList/domItemList.tsx
- size: design
- cause: measuring element props as rendered output
- confidence: sure

## The visibility fallback treats detached elements as drawn
- where: packages/ui/src/isRendered.ts:6 (isRendered)
- scenario: In a browser without checkVisibility, create a visible button in a staging div that has not been attached to the document. The fallback can return true from its computed styles, while the button has no rendered box and cannot take focus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing connection check in fallback
- confidence: sure

## Toast duration settings accept zero and silently use eight seconds
- where: packages/ui/src/kitSettings.ts:68 (uiKitSettingsSchema)
- scenario: Set the Toasts Duration preference to the schema's allowed minimum of 0 ms. A toast whose duration comes from the setting stays for 8,000 ms because the queue rejects 0, even though the preference control represents 0 as an allowed value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: schema minimum disagrees with queue validation
- confidence: sure

## An inner overlay provider can lose to the outer overlay's portal
- where: packages/ui/src/overlays/portalHost.tsx:90 (useOverlayTarget)
- scenario: Inside a dialog portaled into element A, wrap a bare weasel Popover in an OverlayPortalProvider pointing at B, or pass null to send it to the body. The outer dialog's React Aria provider still returns A, and useOverlayTarget takes that before the inner assignment, so the popover opens in A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited React Aria target precedes the explicit subtree assignment
- confidence: sure

## Adding an overlay host around an existing control leaves its next overlay in the old host
- where: packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)
- scenario: Mount a control inside an outer themed element, then enable data-wzl-portal-host on an existing inner wrapper without remounting the control. The next overlay still opens in the outer element even though the inner wrapper is now the nearest opted-in host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached ancestor lookup never observes changes to host markers
- confidence: sure

## An unrelated will-change property is mistaken for a fixed containing block
- where: packages/ui/src/overlays/blockFrame.ts:35 (holdsPositioned)
- scenario: Use a positioned theme host at x=200 with overflow hidden and will-change: transform-origin. The fixed overlay frame is actually viewport-relative, but the substring test tells the frame code to lay it out in the host's coordinates and clip to the host's scrollport. That gives React Aria the wrong available width and can shift or flip the overlay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: will-change substring matching
- confidence: sure

## A transformed overlay host in an iframe loses its local scale
- where: packages/ui/src/overlays/blockFrame.ts:67 (blockFrame)
- scenario: Run the app in the parent document and portal a trigger and its overlay into a positioned div with transform: scale(2) inside a same-origin iframe. The div fails the parent's instanceof HTMLElement test. The frame code reads a scale of 1 and skips converting a 200-client-pixel offset to 100 local pixels, so the overlay no longer meets its trigger.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: element checks use the parent JavaScript realm
- confidence: sure

## A permanent animation prevents tooltip exit
- where: packages/ui/src/overlays/overlayAnimation.ts:46 (useAnimationEnd)
- scenario: Apply an infinite pulse animation to the tooltip itself and close it while the pulse is running. The hook waits on the infinite animation's finished promise alongside the exit transition, leaving the closed tooltip mounted indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: waiting for every running animation without scoping to the exit
- confidence: sure

## An empty overlay frame can leave a scrollbar after its host shrinks
- where: packages/ui/src/overlays/overlayFrame.ts:135 (mountOverlayFrame)
- scenario: Open a popover in a 300px-tall transformed overflow-auto host, unmount the popover, then shrink the host to 150px while its ordinary content fits. The frame is still an absolute 300px box with no caller left to remeasure it, so the host retains scrollable overflow from a closed overlay.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Popover/Popover.tsx, packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: mounted frame has no release lifecycle
- confidence: sure

## A fixed overlay frame caps the stacking order of its children
- where: packages/ui/src/overlays/overlayFrame.module.css:13 (.fixed)
- scenario: Give a popover z-index 1400 so it can appear above a sibling at z-index 1300. In an unscaled positioned portal host, the frame creates its own stacking context at the theme's 1200 popover rung, so the sibling still covers the popover.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: design
- cause: shared frame owns the stacking context
- confidence: sure

## A static preserve-3d or motion-path host is skipped as a containing block
- where: packages/ui/src/overlays/blockFrame.ts:27 (holdsPositioned)
- scenario: Put a bare Popover in a static themed host with transform-style: preserve-3d or offset-path set. The browser positions the popover in that host, but the frame's search skips it and can conclude that React Aria is placing against the viewport. The popover then uses the wrong placement boundary and can be shifted by the host's offset.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing containing-block properties
- confidence: likely

## The body shortcut skips the overlay frame even when the body is transformed
- where: packages/ui/src/overlays/overlayFrame.ts:131 (mountOverlayFrame)
- scenario: Set transform: scale(2) on body and open a top-placed popover portaled there. The body is a scaled containing block, but the frame is skipped. The fallback converts the trigger rect only, and React Aria still bases bounds and the container height used for bottom offsets on the body measured in client pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating every body portal as viewport-relative
- confidence: sure

## The legacy visibility walk stops at shadow boundaries
- where: packages/ui/src/isRendered.ts:10 (isRendered)
- scenario: In a browser without checkVisibility, a button with visibility: visible inside a shadow root can be reported drawn after the shadow host is set to display: none. The walk reaches the shadow root's top-level element and stops before checking the host that hides the button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parentElement traversal ignores the composed tree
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
<!-- done: 13 findings, files read: 13 -->
