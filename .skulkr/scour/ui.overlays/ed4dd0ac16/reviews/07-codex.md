## A focusable image map area disappears from focus discovery when the first image is hidden
- where: packages/ui/src/isRendered.ts:43 (imageOfArea)
- scenario: Two responsive images reference the same map and CSS hides the first image on narrow screens. The focus scope rejects every area because visibility is read from the first image, even while the second image displays the interactive map.
- evidence: read
- severity: medium
- fix: packages/ui/src/isRendered.ts
- size: function
- cause: first matching image wins before visibility is checked
- confidence: sure

## Inherited visibility from a hidden roving root excludes its future tab stop
- where: packages/ui/src/isRendered.ts:28 (drawnBelow)
- scenario: A roving row mounts with visibility:hidden and contains ordinary buttons with no visibility override. isRendered(button, row) falls back to drawnBelow, which reads inherited hidden from the button itself. The row cannot find the button as a future tab stop even though the function explicitly promises to evaluate descendants as drawn after the root is shown.
- evidence: read
- severity: medium
- fix: packages/ui/src/isRendered.ts
- size: design
- cause: computed visibility includes inheritance across the requested boundary
- confidence: sure

## A zoomed overlay subtracts its containing block's border and scroll in the wrong units
- where: packages/ui/src/overlays/blockFrame.ts:57 (blockFrame)
- scenario: A positioned host has a 20px left border and contains an intermediate zoom:2 wrapper without positioning, with an absolute overlay inside. At client x equal to the host's left padding edge, clientToBlock computes 20 / 2 - 20 = -10, although left:0 is the padding edge. The same discrepancy affects a scrolled host. The frame needs to account for the inset at the host's scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/blockFrame.ts
- size: function
- cause: descendant zoom adjusts scale without converting the host inset
- confidence: sure

## A scaled zero-size positioning host loses its scale
- where: packages/ui/src/overlays/blockFrame.ts:81 (scaleOf)
- scenario: A positioned 0-by-0 anchor with transform:scale(2) hosts a menu or popover. It still scales all descendant offsets, but both size ratios fall back to 1. A client delta of 40px converts to a 40px CSS offset and lands 80px away. Zero-size anchors can position overlays without occupying layout space.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/blockFrame.ts
- size: design
- cause: a containing block's own box size is the sole transform scale measurement
- confidence: sure

## An iframe tooltip's pre-placement transitions survive the entry reset
- where: packages/ui/src/overlays/overlayAnimation.ts:22 (useEnterAnimation)
- scenario: An app in the parent window portals a Tooltip into a same-origin iframe and styles it with a positioning transition. Its pre-placement CSS transition belongs to the iframe's realm, so the parent window's instanceof CSSTransition guard misses it. The entry effect leaves the transition running from the unplaced position even though its reset is meant to cancel that movement.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayAnimation.ts
- size: line
- cause: transition classification uses the caller's realm
- confidence: likely

## An unrelated CSS animation can keep a closed tooltip mounted
- where: packages/ui/src/overlays/overlayAnimation.ts:42 (useAnimationEnd)
- scenario: A custom tooltip class adds a finite two-second highlight animation to the tooltip element, with a 100ms exit transition. Dismiss it during the highlight. Exit waits for both animations and keeps the closed tooltip mounted until the highlight ends, even though the highlight was already running and exit started only the transition.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/overlayAnimation.ts
- size: function
- cause: the exit wait includes all running animations on the element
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

<!-- done: 6 findings, files read: 14 -->
