## The open panel’s keyboard disclosure overlaps header actions
- where: packages/ui/src/components/Properties/PropertyPanel.css:37 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: Open a titled collapsible panel with twisty="folded" and a trailing Clear button, then Tab to the disclosure → it becomes visible at the same header edge as Clear with no space reserved for it. Both controls should remain visible and distinct while the disclosure has focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute positioning ignores the actions slot
- confidence: likely

## Enabling collapsibility remounts the panel’s controls
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)
- scenario: Edit a local-state child in a panel that starts with collapsible={false}, then rerender with collapsible={true} while leaving the panel open → the new body wrapper remounts the child and discards its edits and focus. The open panel's contents should survive the change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional body wrapper
- confidence: sure

## A grade leaves descendant controls on the stance accent
- where: packages/ui/src/components/Properties/PropertyPanel.stance.css:366 (stance accent rule)
- scenario: Render a danger-grade debug panel with a slider in a theme that provides a debug accent, with no explicit tint → the frame uses danger but the slider still takes the debug accent. The documented appearance color precedence puts grade ahead of stance.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/gen-stances.ts
- size: function
- cause: descendant recoloring skips grade
- confidence: sure

## A nested panel cannot turn off text selection
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:75 (PropertyPanel)
- scenario: Place a panel with selectable={false} inside a debug panel and drag across an ordinary text row in the inner panel → the outer panel's descendant CSS still enables selection in the inner panel and its list. The inner panel's explicit false should suppress that selection.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/family.css
- size: function
- cause: false shares the missing attribute and ancestor selectors cross panel boundaries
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

<!-- done: 4 findings, files read: 11 -->
