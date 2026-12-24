## Image map areas disappear from focus discovery when the first image using the map is hidden
- where: packages/ui/src/isRendered.ts:44 (imageOfArea)
- scenario: A responsive page uses one named map with desktop and mobile copies of an image. At the mobile breakpoint the first copy has display:none and the second is visible. The helper selects the first copy by document order, so its areas are reported undrawn even though the visible copy exposes them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first matching image wins regardless of visibility
- confidence: sure

## The stepper settings offer a zero-millisecond repeat interval
- where: packages/ui/src/kitSettings.ts:46 (uiKitSettingsSchema)
- scenario: Set Repeat interval to the minimum offered by the schema and hold a NumberField stepper. The interval is passed through useStepRepeat as zero, asking the browser to run steps as fast as its timer clamp allows rather than establishing a meaningful repeat period.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scheduling interval uses the delay minimum
- confidence: likely

## Measured buttons can silently undercount component labels inside a nested Set
- where: packages/ui/src/nodeText.ts:32 (reusableNode)
- scenario: Pass domButton.measure children shaped like [['Save ', new Set([<ShortcutLabel key="shortcut" />])]], with ShortcutLabel rendering visible text and no labelText override. reusableNode sees only the outer array and processes no branch that exposes the Set to opaqueElementIn, which ignores the Set. nodeText then enters the Set but cannot see the component's rendered text. Measurement silently uses 'Save ' instead of requesting labelText as documented.
- evidence: read
- severity: low
- fix:
- size: function
- cause: iterable normalization skips nested collections inside arrays
- confidence: sure

## Overlay placement ignores real scaling on thin containing blocks
- where: packages/ui/src/overlays/blockFrame.ts:82 (scaleOf)
- scenario: A 1px-high positioned anchor strip is scaled to half size with transform: scaleY(.5) and hosts an overlay placed with targetInBlockUnits. Its DOMRect height is .5 and offsetHeight is 1, so the function reports scaleY 1. A 40-client-pixel offset becomes 40 local pixels and lands 20 client pixels from the block corner instead of 40.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute rounding tolerance masks real scale on small boxes
- confidence: sure

## Intervening CSS zoom shifts overlays away from a bordered containing block's padding edge
- where: packages/ui/src/overlays/blockFrame.ts:57 (blockFrame)
- scenario: A portal frame sits under a static wrapper with zoom:2 inside a positioned host with a 10px border. The local left offset is zoomed but the host border remains 10 client pixels. clientToBlock divides by the combined scale and then subtracts the full 10px inset. That makes the frame land another 10 client pixels left of the intended origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inset stays in host pixels after offsets switch to child pixels
- confidence: sure

## Tooltip entry fails to cancel pre-placement transitions in a same-origin iframe
- where: packages/ui/src/overlays/overlayAnimation.ts:21 (useEnterAnimation)
- scenario: Render Tooltip from the parent React realm into a same-origin iframe portal with a transition already running before placement. The transition is an instance of the iframe's CSSTransition, so the parent constructor test skips cancellation. The pre-placement transition can continue from the unplaced geometry instead of letting the entry style start from the placed tooltip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transition constructor comes from the caller's realm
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
