## Nested property groups keep the outer list's field height and padding
- where: packages/ui/src/components/Properties/PropertyList.css:11 (list field metrics)
- scenario: Place a PropertyGroup with spacing="normal" and a direct number field inside a PropertyList with spacing="tight" → the group resets its row gaps, but the field still uses the outer list's 18px height and 5px padding. Normal spacing promises 20px and 6px. The inherited aliases were already resolved on the outer list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyGroup.css, packages/ui/src/components/Properties/Subpanel.css
- size: line
- cause: field metric aliases resolve only at the list boundary
- confidence: sure

## ColorPairingBrokenBySlider renders a text box in place of the slider
- where: packages/ui/src/components/Properties/PropertyList.stories.tsx:77 (ColorPairingBrokenBySlider)
- scenario: Open the story to inspect color pairing around a slider → the divider is a native text input marked “full width row.” The pairing works, but the named slider example is missing.
- evidence: read
- severity: low
- size: line
- cause: story renders a different divider control
- confidence: sure

## The keyboard-revealed fold button can appear outside a well panel's header
- where: packages/ui/src/components/Properties/PropertyPanel.css:36 (quiet trailing twisty)
- scenario: Render an open collapsible PropertyPanel with motif={well()} and twisty="folded", then Tab to the disclosure → the button uses absolute positioning, but the well's header and row establish no containing block. The button appears at the trailing midpoint of an unrelated positioned ancestor or the initial containing block instead of the well header.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/well.module.css
- size: line
- cause: absolute disclosure relies on motif-specific positioning
- confidence: sure

## An explicit tint leaves the graded panel title and border in the grade hue
- where: packages/ui/src/components/Properties/PropertyPanel.stance.css:321 (graded panel overrides)
- scenario: Give a default sheet panel grade="danger" and a green tint → its fill and control accents use green, but its border and title still use danger red. The documented appearance precedence gives an explicit tint priority over grade.
- evidence: read
- severity: low
- fix: packages/ui/scripts/stanceCss.ts
- size: line
- cause: grade color slots omit the explicit tint fallback
- confidence: sure

## NoTitle ignores the story's packing control
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:92 (NoTitle)
- scenario: Set the NoTitle story's Pack control to pairs → its only slider keeps spanning the full width, although pairs should put that unspecialized row in the first column. The story receives the shared pack arg but drops it before rendering PropertyList.
- evidence: read
- severity: low
- size: line
- cause: render leaves pack out of the list props
- confidence: sure

## TintList opens every tail with Bubbles settings regardless of the card's kind
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:587 (TintList)
- scenario: Open the Classic or Wavy card → its Shape select says bubbles and exposes the Bubbles parameters. Changing Shape to Wavy still leaves the card's original kind label and tint. The body and the card should show the same kind and shape-specific controls.
- evidence: read
- severity: low
- size: function
- cause: TailBody keeps a separate shape and ignores the selected item
- confidence: sure

## TintList discards parameter edits when a card is closed
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:340 (TailBody)
- scenario: Change the first tail's Angle from 115 to 140, open the second tail, then reopen the first → the first tail returns to 115. EffectList unmounts closed bodies, and the story keeps the tail's edited parameters only in that unmounted body.
- evidence: read
- severity: low
- size: design
- cause: parameter state lives in the disposable card body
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

<!-- done: 7 findings, files read: 9 -->
