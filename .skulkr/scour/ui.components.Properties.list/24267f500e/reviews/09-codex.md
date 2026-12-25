## Changing whether a panel is collapsible remounts its children
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)
- scenario: Enable folding on an already open inspector with an uncontrolled input holding a draft. React replaces the provider at the body position with a div and mounts a fresh provider subtree, losing the draft and focus even though the inspector stayed open.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditional wrapper changes the reconciled tree
- confidence: sure

## Read-only rows ignore the list's field height
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:7 (.readout)
- scenario: In a tight property list, switch an 18px numeric input to read-only. The output has the regular control height as its minimum, so the row grows instead of retaining the list's field height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout uses the standalone control height
- confidence: sure

## A nested panel cannot opt out of its ancestor's text selection
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:77 (PropertyPanel)
- scenario: Nest a normal inspector with selectable={false} in a selectable debug panel. The false prop emits no marker, so the ancestor's selection rule still explicitly gives the inner panel and its property rows user-select: text. Dragging across ordinary inner row text can select it despite the opt-out.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/family.css
- size: function
- cause: selection mode lacks a nested opt-out boundary
- confidence: sure

## The keyboard-focused fold button overlays header actions
- where: packages/ui/src/components/Properties/PropertyPanel.css:37 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: In an open sheet panel with twisty="folded" and a trailing switch passed as actions, tab from the switch to the fold button. The button becomes visible at the same trailing edge as the switch and covers part of that action, instead of showing a distinct focus target. The default sheet places both in the same positioned header.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: revealed absolute button shares the action slot's coordinates
- confidence: sure

## Long read-only text can cover the next property in a paired list
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:11 (.readout)
- scenario: Put a read-only string field showing a sentence or long document title beside another field in a narrow pack="pairs" panel. The output can shrink to its cell but its nowrap text neither wraps nor clips, so it paints into the neighboring row's space.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shrinking readout box leaves nowrap text overflow visible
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
packages/ui/src/components/Properties/PropertyPanel.tsx
packages/ui/src/components/Properties/PropertyReadout.module.css

<!-- done: 5 findings, files read: 11 -->
