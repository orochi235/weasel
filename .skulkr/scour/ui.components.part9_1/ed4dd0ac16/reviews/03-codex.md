## Mixed switches leave the native checkbox state binary
- where: packages/ui/src/components/Switch/Switch.tsx:56 (Switch)
- scenario: Render a mixed switch with isSelected=false → the input is given a checkbox role and aria-checked="mixed", but its native indeterminate property is false. Accessibility mappings that prioritize native checkbox state can expose it as unchecked, and native :indeterminate does not match. The native state should agree with the mixed state the component advertises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed state is written only to ARIA
- confidence: likely

## Uncontrolled tabs keep a disabled tab selected when no enabled tab remains
- where: packages/ui/src/components/Tabs/Tabs.tsx:94 (KeepChosen)
- scenario: Select A, then disable A while all other tabs are disabled → freeKeyFrom returns null and the previous key stays selected, so A's panel and selected marker remain. The same all-disabled collection opened from scratch has no selection. Starting with defaultSelectedKey pointing to a disabled tab also leaves that tab selected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fallback handles a replacement key but never clears an invalid key
- confidence: sure

## Horizontal tabs inside a vertical tab panel inherit the outer vertical layout
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (.tabs[data-orientation="vertical"] .list)
- scenario: Nest horizontal tabs inside an outer vertical tab's panel → the outer vertical descendant selectors also match the inner list and tabs. The inner tabs stack vertically and put their selection indicator on the side while their keyboard navigation remains horizontal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vertical selectors cross nested tab-set boundaries
- confidence: sure

## The curved tab rule goes outside the bend on part of an S-shaped track
- where: packages/ui/src/components/Tabs/TabRule.tsx:31 (TabRule)
- scenario: Lay tabs along a path with a left bend followed by a right bend → the rule and selected marker use the side chosen from the midpoint for the entire path. Tabs on the opposite bend open their bevel toward their own local inside edge, but the rule is drawn along their outside edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a single midpoint determines the offset side for both bends
- confidence: sure

## The arc story reselects a removed section when the tab count grows
- where: packages/ui/src/components/Tabs/lab/TabsArcView.tsx:39 (TabsArcView)
- scenario: Set Tabs to 6 and select Fonts, then reduce Tabs to 4 → Export is shown as the selected fallback, but the stored selection is still Fonts. Clicking Export leaves the stored selection untouched because React Aria already sees Export as selected. Increase Tabs to 6 and the story switches back to Fonts despite the click on Export.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the visible fallback never updates the stored selection
- confidence: likely

## A long unbroken toast message can overlap its dismiss button
- where: packages/ui/src/components/Toast/Toast.module.css:47 (.content)
- scenario: Show a URL or long unbroken filename in a toast description in a narrow window → the content flex item shrinks, but the string can overflow its box into the dismiss button or outside the stack. The message should wrap inside its assigned width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the shrinking text column has no overflow wrapping
- confidence: sure

## A tall toast stack hides notifications beyond its available height
- where: packages/ui/src/components/Toast/Toast.module.css:1 (.region)
- scenario: In a short landscape viewport or a small positioned portal container, queue five sticky notifications with multiline descriptions → the corner stays anchored but the stack extends past the opposite edge. Users cannot see or reach all the dismissal buttons by scrolling the stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the corner stack has no height constraint or scrolling
- confidence: sure

## Default toast placement anchors to a transformed theme host instead of the viewport
- where: packages/ui/src/components/Toast/Toast.tsx:81 (ToastRegion)
- scenario: Mount ToastRegion without a portal override inside a themed app root using transform: translateZ(0) → the default overlay portal mounts in that root and the root becomes the containing block for the fixed stack. Toasts appear at the root's corner and move with it when the page scrolls, although the default promises a viewport corner.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.module.css
- size: design
- cause: fixed positioning inside the theme portal assumes a viewport containing block
- confidence: sure

## Textarea line spacing depends on stylesheet order
- where: packages/ui/src/components/TextArea/TextArea.module.css:5 (.frame)
- scenario: Load the shared Field stylesheet after the TextArea stylesheet, for example through a consumer CSS bundle ordered that way → the shared frame's line-height: 1 wins over the textarea frame's 1.4 at equal specificity. The textarea inherits the tighter line height and renders a shorter box for the same rows value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: two equally specific frame classes set line height on the same element
- confidence: sure

## Files read

packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx
packages/ui/src/components/Switch/Switch.tsx
packages/ui/src/components/Switch/index.ts
packages/ui/src/components/Tabs/TabListAlong.tsx
packages/ui/src/components/Tabs/TabRule.tsx
packages/ui/src/components/Tabs/Tabs.module.css
packages/ui/src/components/Tabs/Tabs.stories.tsx
packages/ui/src/components/Tabs/Tabs.tsx
packages/ui/src/components/Tabs/index.ts
packages/ui/src/components/Tabs/lab/TabsArc.stories.module.css
packages/ui/src/components/Tabs/lab/TabsArc.stories.tsx
packages/ui/src/components/Tabs/lab/TabsArcView.tsx
packages/ui/src/components/TextArea/TextArea.module.css
packages/ui/src/components/TextArea/TextArea.stories.tsx
packages/ui/src/components/TextArea/TextArea.tsx
packages/ui/src/components/TextArea/index.ts
packages/ui/src/components/Toast/Toast.module.css
packages/ui/src/components/Toast/Toast.stories.module.css
packages/ui/src/components/Toast/Toast.stories.tsx
packages/ui/src/components/Toast/Toast.tsx

<!-- done: 9 findings, files read: 21 -->
