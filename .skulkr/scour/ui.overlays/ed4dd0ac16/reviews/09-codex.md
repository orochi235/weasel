## Distinct row IDs can produce the same detail element ID
- where: packages/ui/src/idTokenFor.ts:4 (idTokenFor)
- scenario: A DataGrid expands rows keyed "A\u2000B" (an en quad) and "A 00B" → both detail IDs end in A%2000B, so ID references cannot uniquely resolve their own detail element. The two valid row keys need distinct encodings.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: variable-width escapes have no terminator
- confidence: sure

## Image-map areas can inherit visibility from the wrong image
- where: packages/ui/src/isRendered.ts:43 (imageOfArea)
- scenario: Put a hidden image with usemap="#Overview" before a visible image with usemap="#overview", with two maps named Overview and overview. The lookup for an area in the lowercase map matches the first image after lowercasing both references, so the focus scope skips the visible area's link. Image-map names match case-sensitively.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: case-folded map references
- confidence: sure

## A component inside a fragment's Set escapes button label validation
- where: packages/ui/src/nodeText.ts:15 (opaqueElementIn)
- scenario: Measure a domButton with no labelText and children consisting of a fragment containing a Set with a keyed translation component. reusableNode leaves the fragment intact, then opaqueElementIn skips its Set. nodeText reads the translation element's props.children as empty and measurement misses the visible label. The same translation component in an array triggers the documented request for labelText.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: opaque-element detection traverses arrays only
- confidence: sure

## Zoom between an overlay and its containing block misplaces overlays at borders
- where: packages/ui/src/overlays/blockFrame.ts:98 (clientToBlock)
- scenario: An overlay frame lies under a zoom: 2 wrapper inside an unscaled positioned containing block with a 10px left border. At the padding edge the desired left is 0. The frame treats the 10 client px from the border-box corner as 5 overlay px, then subtracts the full 10 block px inset and writes -5px. Frame placement needs to subtract the block's border and scroll displacement in client px before converting to overlay px.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: block insets subtracted in overlay units
- confidence: sure

## Narrow containing blocks lose substantial scale changes
- where: packages/ui/src/overlays/blockFrame.ts:81 (scaleOf)
- scenario: A positioned 1px-wide anchor wrapper for a custom menu is under transform: scale(0.5). Its drawn width is 0.5px, so scaleOf gives 1 in x and the correct 0.5 in y for a tall wrapper. A menu positioned 80 client px to the side receives an 80px local offset and lands only 40 client px away. The mapping needs to retain the horizontal scale even when the block itself is narrow.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fixed one-pixel tolerance for detecting scale
- confidence: sure

## Tooltip entry fails to cancel preplacement transitions in iframe portals
- where: packages/ui/src/overlays/overlayAnimation.ts:20 (useEnterAnimation)
- scenario: A tooltip rendered by a parent window portals into a same-origin iframe and has a transition on positioning styles. When placement becomes ready, its existing transitions are iframe CSSTransition objects and fail the parent window instanceof test. The old transition from the unplaced position survives the step intended to cancel it.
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
<!-- done: 6 findings, files read: 14 -->
