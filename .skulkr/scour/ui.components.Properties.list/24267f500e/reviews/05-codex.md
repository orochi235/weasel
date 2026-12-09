## A spanned color row still occupies one column in the default list
- where: packages/ui/src/components/Properties/PropertyList.css:21 (default packing)
- scenario: Render a color PropertyRow with span in a default PropertyList. The row gets both the color and span classes, but the default rule excludes colors and the span rule applies only to pairs. The row occupies half the grid despite the explicit full-width request.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.tsx
- size: line
- cause: default packing ignores span on color rows
- confidence: sure

## Paired lists only span headings at level three
- where: packages/ui/src/components/Properties/PropertyList.css:36 (paired heading selector)
- scenario: Place an h2 section heading before two rows in a pairs list embedded at a higher heading level. The h2 occupies the first cell and the first control sits beside it. The documented heading exception should put the heading across the grid and pair the two controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full-width heading selector hardcodes h3
- confidence: sure

## An untitled open panel with a folded-only twisty cannot be folded by pointer
- where: packages/ui/src/components/Properties/PropertyPanel.css:43 (hidden trailing twisty)
- scenario: Render a PropertyPanel with collapsible and twisty="folded" and omit its optional title. While open, the only disclosure control is transparent and has pointer events disabled. There is no clickable title to take its place, so a pointer user cannot fold the panel.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyPanel.tsx
- size: line
- cause: quiet mode assumes a clickable title
- confidence: sure

## The keyboard-revealed panel twisty overlaps header actions
- where: packages/ui/src/components/Properties/PropertyPanel.css:35 (quiet trailing twisty positioning)
- scenario: Render an open default-sheet panel with twisty="folded" and a header switch. Tab from the switch to the disclosure. The disclosure is positioned at the header's inline end, where the actions already sit, so the focused control is drawn over the switch. Both controls need distinct space when visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the focus-visible overlay uses the space occupied by actions
- confidence: sure

## Accent-referenced tint invalidates the panel fill and scoped accent
- where: packages/ui/src/components/Properties/PropertyPanel.stance.css:345 (tinted panel accent)
- scenario: Set tint={{ ref: 'accent' }} on a panel, or select a theme tint-list entry that references accent. The inline tint is var(--wzl-accent), while the same element resolves --wzl-accent through --_s-accent back to --wzl-tint. The cycle invalidates the tint and scoped accent, so the default sheet loses its computed fill and controls lose their accent. The panel should use the surrounding accent as its tint.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts, packages/ui/src/components/Properties/PropertyPanel.tsx
- size: design
- cause: tint and scoped accent depend on each other
- confidence: sure

## The NoTitle story ignores its packing control
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:92 (NoTitle)
- scenario: Change the shared pack control from auto-color to pairs. The story only reads title and width and still renders a default PropertyList, so its slider continues to span the grid. The story should pass the chosen packing to the list or omit the packing control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the render function drops the pack argument
- confidence: sure

## Every card in TintList initially edits the same shape
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:587 (TintList)
- scenario: Open the Classic or Wavy card. Its editor says the shape is Bubbles and displays a Bubbles subpanel. The body renderer discards the item and TailBody always initializes to bubbles, so the card label and editable shape disagree immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the editor shape is disconnected from the card kind
- confidence: sure

## TintList discards a card's edits when it closes
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:340 (TailBody)
- scenario: Change a tail's length, open a different card, then return to the first. EffectList unmounts the closed body, and the demo keeps its parameters only in TailBody local state, so length returns to 60. A card's settings should survive switching cards.
- evidence: read
- severity: low
- fix:
- size: function
- cause: card data lives in a conditionally mounted editor
- confidence: sure

## Two panel stories present sliders that discard input
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:96 (NoTitle and ListWithoutChrome)
- scenario: Drag Just a slider in NoTitle or Bare in ListWithoutChrome, or change either with the keyboard. Both are enabled controlled sliders with a fixed value of 50 and a no-op change handler, so neither retains the new value. The examples should keep the edits in state or render the sample as read-only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed controlled values paired with no-op handlers
- confidence: sure

## Files read

packages/ui/src/components/Properties/PropertyList.css
packages/ui/src/components/Properties/PropertyList.stories.module.css
packages/ui/src/components/Properties/PropertyList.stories.tsx
packages/ui/src/components/Properties/PropertyList.tsx
packages/ui/src/components/Properties/PropertyNote.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.css
packages/ui/src/components/Properties/PropertyPanel.stance.css
packages/ui/src/components/Properties/PropertyPanel.stories.module.css
packages/ui/src/components/Properties/PropertyPanel.stories.tsx
<!-- done: 9 findings, files read: 9 -->
