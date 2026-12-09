## The color pairing interruption story never renders its advertised slider
- where: packages/ui/src/components/Properties/PropertyList.stories.tsx:72 (ColorPairingBrokenBySlider)
- scenario: Open Color Pairing Broken By Slider → the divider is a text box, so the example never shows how a slider interrupts color pairing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story name and rendered control diverged
- confidence: sure

## Inner spacing presets leave field height and padding at the outer list's preset
- where: packages/ui/src/components/Properties/PropertyList.css:11 (.list)
- scenario: Put a loose PropertyGroup inside a tight PropertyList and render a number or text field directly in the group → the group gets its loose row gaps, but its controls still inherit the list's 18px field height and 5px horizontal field padding. The nearest explicit preset is supposed to set all of those metrics.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyGroup.css, packages/ui/src/components/Properties/Subpanel.css, packages/ui/src/components/Properties/PropertyRow.css
- size: function
- cause: field tokens resolve at the enclosing list before inner presets apply
- confidence: sure

## Heading levels other than h3 occupy one cell in paired lists
- where: packages/ui/src/components/Properties/PropertyList.css:36 (.listPairs heading selector)
- scenario: Add an h4 heading to a paired PropertyList within an h3 sidebar section, followed by two fields → the first field sits beside the heading and the second goes on the next row. PropertyList documents headers as spanning the grid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full-width selector hard-codes one heading level
- confidence: sure

## A quiet twisty can appear outside a titlebar panel on keyboard focus
- where: packages/ui/src/components/Properties/PropertyPanel.css:35 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: Render an open collapsible PropertyPanel with the titlebar motif and twisty="folded" inside a positioned sidebar, then Tab to its disclosure → the button appears at the sidebar's end and vertical midpoint. The titlebar strip establishes no containing block for this absolutely positioned button, which should appear at the end of the panel's own heading.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/titlebar.module.css, packages/ui/src/components/MotifFrame/motifs/well.module.css, packages/ui/src/components/MotifFrame/motifs/divider.module.css
- size: function
- cause: quiet twisty assumes every motif positions its heading wrapper
- confidence: sure

## A graded sheet keeps its grade-colored edge and title when given an explicit tint
- where: packages/ui/src/components/Properties/PropertyPanel.stance.css:324 (graded panel slots)
- scenario: Render the default sheet with grade="danger" and a blue tint → the fill mixes blue and the controls use blue, while the border and title still use the danger color. The documented appearance precedence gives the explicitly named tint priority over grade.
- evidence: read
- severity: low
- fix: packages/ui/scripts/stanceCss.ts
- size: function
- cause: grade's border and title bypass the tint fallback
- confidence: sure

## NoTitle exposes a packing control that has no effect
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:92 (NoTitle)
- scenario: Set Pack to pairs in Forge's No Title story → the slider still occupies the full grid instead of one cell. Forge inherits the common pack arg and the renderer omits it from PropertyList.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited story argument dropped by render
- confidence: sure

## The TintList editor shows Bubbles parameters for Classic and Wavy cards
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:587 (TintList)
- scenario: Load Tint List with the Classic card open, or open Wavy → each opens with Shape set to bubbles and shows the Bubbles subpanel. Each card should open with the parameters for the kind shown in its own header. Changing Shape also leaves the header and tint tied to the original kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: renderBody discards the item and edits an independent shape
- confidence: sure

## TintList forgets a card's settings when its editor closes
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:340 (TailBody)
- scenario: Change the open tail's Angle, open another tail, and reopen the first → Angle returns to 115°. EffectList removes a closed card's renderBody subtree, so the edited values need to be held with the item to survive closing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: item settings live in an editor that unmounts on close
- confidence: sure

## The Bubbles Gap slider starts at a value its track cannot select
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:348 (TailBody)
- scenario: Open the Bubbles parameters → the Gap readout starts at 0.15, between the track's 0.14 and 0.16 stops. A drag away and back cannot restore the displayed starting value with the configured 0.02 step from -1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial state is off the slider's step grid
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
