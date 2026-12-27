## Undoing a variation restore loses the branches from the next restore
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:223 (SemanticDrawer)
- scenario: Start with different dark and light rules, turn Varies by mode off, and turn it back on to restore both branches. Undo that last toggle while the drawer is open. The rule becomes flat again, but the restore already popped the saved variation from the drawer state. Turning variation back on now copies the flat rule into both modes instead of restoring the original branches.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: design
- cause: shelved variation state lives outside draft history
- confidence: sure

## Selecting a ramp with no usable step writes an empty step
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)
- scenario: Edit a flat step rule and choose a ramp whose dark and light step lists are disjoint. The Ramp picker offers it because it includes every ramp by name. The search has no step that derives across both modes, so the handler writes an empty step and breaks the semantic. The picker should prevent that choice for this rule or produce a valid varying step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ramp choices ignore step search results
- confidence: sure

## Drawer omits the mode where a semantic produced no token
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:302 (SemanticDrawer)
- scenario: Give a mode-varying semantic a branch for light only and open its drawer. The main table has a dark column with a dash, but the drawer drops the dark row altogether because it only maps cells with produced tokens. A row for dark with an empty output would show where the rule failed, even if it has no pin or contrast result there.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: drawer rows are derived from token presence
- confidence: sure

## Slider previews create undo entries even when the drag is canceled
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)
- scenario: Drag Base, pause for more than the 500 ms history coalescing window, drag farther, and press Escape. The control sends the original value back, so the visible scale resets. Each preview already went through history.update, so Undo can bring back intermediate values from the canceled drag. ConstraintsPanel sends its slider previews through the same commit path in both the Palette Lab and categorical ramp editor. A canceled drag should leave no undo entries.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/palette/ConstraintsPanel.tsx, apps/theme-editor/src/ThemeWorkbench.tsx, apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: design
- cause: previews routed to the commit callback
- confidence: sure

## Min hue gap readout rounds away the fractional degrees stored by the editor
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:81 (ConstraintsPanel)
- scenario: Open the default palette with ten colors and a hue floor share of 0.9. The generator uses 32.4°, but the one-degree slider step sets a zero-decimal readout and the control shows 32°. The readout should show fractional degrees where the conversion produces them, independently of the drag step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout precision inherited from the drag step
- confidence: sure

## Offset picker offers semantics with no ramp position
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)
- scenario: Switch an editable Weasel semantic to Offset, then choose fg-muted in From. The picker accepts it because it lists every other semantic, but fg-muted is a CSS color literal in each mode and has no ramp position. Derive reports an invalid rule and drops the output. The picker should disable that source for an offset.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/ruleSearch.ts
- size: function
- cause: offset source options are not checked for a ramp position
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx

<!-- done: 6 findings, files read: 5 -->
