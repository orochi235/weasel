## A hidden image can suppress a visible image-map link
- where: packages/ui/src/isRendered.ts:43 (imageOfArea)
- scenario: A responsive page renders mobile and desktop images using the same named map, with the mobile image first and hidden at desktop widths. The first matching image makes isRendered return false for the area, so createDomFocusScope excludes its link even though the desktop image draws that hotspot.
- evidence: read
- severity: medium
- size: function
- cause: only the first matching image contributes visibility
- confidence: sure

## Case folding can pick an image belonging to a different map
- where: packages/ui/src/isRendered.ts:42 (imageOfArea)
- scenario: A hidden image uses #Overview and a visible one uses #overview, with two maps bearing those distinct names. For the visible map's area, the first image wins the folded comparison and its link is excluded from the focus scope. Map name matching is case-sensitive.
- evidence: read
- severity: low
- size: line
- cause: case-insensitive comparison of map references
- confidence: sure

## A static zoom wrapper can be mistaken for the overlay's containing block
- where: packages/ui/src/overlays/blockFrame.ts:34 (containingBlock)
- scenario: An absolute overlay sits inside a static wrapper with zoom: 2, inside a position: relative panel. CSSOM can return the static wrapper as offsetParent because its effective zoom differs from the panel's. The panel still establishes the overlay's CSS containing block. Treating the wrapper as the block shifts placement when the wrapper and panel start at different client coordinates.
- evidence: read
- severity: medium
- size: function
- cause: offsetParent can stop at a zoom boundary independently of CSS positioning
- confidence: likely

## Overlay zoom incorrectly scales the containing block's border and scroll inset
- where: packages/ui/src/overlays/blockFrame.ts:57 (blockFrame)
- scenario: A positioned overlay frame has zoom: 2 inside an unscaled containing block with a 10px border. Its left: 0 starts 10 client pixels inside the border box. The returned frame doubles the scale and keeps insetLeft at 10, so clientToBlock maps that padding edge to left: -5px instead of 0. The same unit mismatch affects the block's scroll displacement.
- evidence: read
- severity: medium
- size: line
- cause: adjusted scale and unadjusted inset use different units
- confidence: sure

## A small containing block can lose a real scale factor
- where: packages/ui/src/overlays/blockFrame.ts:80 (scaleOf)
- scenario: An icon-sized positioned portal host is 16px wide and has transform: scale(.95). Its client width is 15.2px, so scaleOf returns 1. Client-to-block conversion then leaves a 200px offset at 200 CSS px, which renders at 190 client px instead of 200. A narrow anchor can host an overlay that extends far past its own box.
- evidence: read
- severity: low
- size: function
- cause: a one-pixel size tolerance masks real scaling on small boxes
- confidence: sure

## Placement transitions survive entry cleanup in an iframe
- where: packages/ui/src/overlays/overlayAnimation.ts:21 (useEnterAnimation)
- scenario: A Tooltip rendered into a same-origin iframe has a CSS transition running on its placement when it becomes ready. The iframe's getAnimations returns a transition from its own window, which fails instanceof CSSTransition in the parent window running the hook. The transition keeps moving the tooltip and the entry state waits for it despite the cleanup intended for pre-placement transitions.
- evidence: read
- severity: low
- size: line
- cause: transition recognition uses the caller's window constructor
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
