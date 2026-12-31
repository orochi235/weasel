## A mid-gray solid badge can have the same text and fill color
- where: packages/ui/src/components/Badge/Badge.module.css:100 (solid variant)
- scenario: Give a solid pill a CSS tint of `oklch(0.57942 0 0)`. The foreground formula returns OKLCH lightness 0.58, almost identical to the fill. The label becomes illegible even though opaque white or near-black would contrast with the fill.
- evidence: read
- severity: medium
- size: line
- cause: the contrast switch interpolates through the fill color
- confidence: sure

## Solid badges choose dark ink for translucent light fills over dark surfaces
- where: packages/ui/src/components/Badge/Badge.module.css:100 (solid variant)
- scenario: Give a solid pill a tint of `rgb(255 255 255 / 10%)` on a dark toolbar. The pill still looks dark after the fill composites onto the toolbar, yet the formula reads the tint's uncomposited white channels and sets near-black opaque text. The rendered label needs light ink on that background.
- evidence: read
- severity: medium
- size: design
- cause: contrast calculation ignores the fill's alpha and backdrop
- confidence: sure

## Removable badges use horizontal baseline offsets in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:303 (.remove)
- scenario: Render a removable pill in a Japanese `writing-mode: vertical-rl` paragraph. The negative top margin subtracts the button's inline advance and the bottom offset moves it along the text instead of across the line toward the glyph center. The remove box can overlap the last glyph and the reserved space for it does not match its placement.
- evidence: read
- severity: medium
- size: function
- cause: physical vertical offsets on a writing-mode-relative baseline
- confidence: likely

## Powerline caps and padding fail to mirror under CSS direction
- where: packages/ui/src/components/Badge/Badge.module.css:402 (.powerline:dir(rtl))
- scenario: Place a two-chip chevron Powerline inside a container with `style={{ direction: 'rtl' }}`. The flex row reverses, but `:dir(rtl)` follows HTML directionality so neither the SVG nor its left/right inset swap follows that CSS declaration. The first chip's outgoing cap faces away from the second chip's incoming edge.
- evidence: read
- severity: medium
- size: function
- cause: HTML directionality used in place of computed CSS direction
- confidence: sure

## The story's padding control describes removing insets that the badge keeps
- where: packages/ui/src/components/Badge/Badge.stories.tsx:44 (meta.argTypes.padding)
- scenario: Select a shield and enter `0` in Padding to replace the shape's own padding as instructed. The requested base padding becomes zero but the shield's fitted insets remain. The control needs to describe replacing size padding and keeping shape insets.
- evidence: read
- severity: low
- size: line
- cause: the control description conflates size padding with outline insets
- confidence: sure

## The crawl slider reports bump steps as full cycles
- where: packages/ui/src/components/Badge/Badge.stories.tsx:48 (meta.argTypes.crawl)
- scenario: Set Crawl to 1 in Compose Showcase and watch SPIKES. `useCrawlPhase` advances one bump step per second, and `Spikes` distributes 48 of those steps around the perimeter. Tracking a spike around the entire outline takes about 48 seconds, while the control advertises one cycle per second.
- evidence: read
- severity: low
- size: line
- cause: the story labels a rate in bump steps using the wrong unit
- confidence: sure

## Root keyboard handlers disappear when the label also handles the key
- where: packages/ui/src/components/Badge/Badge.tsx:256 (Badge)
- scenario: Supply a root `onKeyDown` for Escape to close a filter editor and `labelProps.onKeyDown` for the badge's label shortcuts. On a non-removable badge, the `...own` spread silently replaces the root handler. Adding `onRemove` to the same clickable badge sends the two handlers to separate elements and both can observe the bubbling key event.
- evidence: read
- severity: medium
- size: function
- cause: root and label handlers are overwritten instead of composed on the shared element
- confidence: sure

## Label padding can beat the badge's own style on their shared root
- where: packages/ui/src/components/Badge/Badge.tsx:245 (Badge)
- scenario: Give a non-removable badge `labelProps={{ style: { paddingLeft: 20 } }}` and `style={{ padding: 4 }}`. The merged style retains both keys and `liftPadding` applies the label's 20px left longhand over the badge's shorthand. The badge's own style is documented to win, so its explicitly set shorthand should supply 4px on the left as well.
- evidence: read
- severity: low
- size: function
- cause: merging style keys before resolving overlapping padding declarations
- confidence: sure

## Static pills run the crawl render loop with no outline to animate
- where: packages/ui/src/components/Badge/Badge.tsx:217 (Badge)
- scenario: Set a nonzero Crawl in All Shapes, which includes the CSS pill and plain shapes, or keep crawl set while changing a composed badge to a pill. The hook still updates phase state on every visible animation frame, and the entire Badge rerenders even though the CSS shape draws no SVG and reads no phase.
- evidence: read
- severity: low
- size: function
- cause: animation scheduling is independent of the shape that will render
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 9 findings, files read: 4 -->
