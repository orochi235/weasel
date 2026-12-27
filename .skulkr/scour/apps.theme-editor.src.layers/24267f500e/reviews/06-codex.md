## Undoing a flatten leaves a stale variation restore switch
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:230 (SemanticDrawer)
- scenario: Open a light/dark rule, turn off Varies by mode, then undo from the workbench with the drawer still open. The restored rule is already varied, but the drawer still offers the shelved Varies by mode switch. Turning it on writes the entire already-varied rule into one mode branch, introducing a nested variation where undo had restored a plain leaf.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: design
- cause: local shelf is independent of document history
- confidence: sure

## Switching to a ramp with no common usable step writes an empty step
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)
- scenario: Give a flat step rule a valid starting ramp, then choose a second ramp whose step names differ between light and dark with no shared name. The Ramp picker offers the second ramp, and search.steps returns an empty list because each candidate must derive in both modes. The edit writes an empty step and the rule stops producing its token. The picker should prevent selecting a ramp it cannot write a usable flat step for.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ramp options ignore the step applicability check
- confidence: sure

## Cancelling a scale slider drag leaves the changed scale in the draft
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:162 (ScaleSection)
- scenario: Drag Base, then cancel the pointer interaction. The live callbacks already called the workbench's history.update, and the slider's cancellation has no handler to restore the original scale. The drag should preview the new base and discard it on cancellation.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: function
- cause: live input wired to history commit
- confidence: sure

## Scale diagnostics omit failures in off-screen density selections
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:179 (ScalesLayer)
- scenario: Keep the workspace at comfortable density and load a scale whose base varies by density with only a comfortable branch. The ladder evaluates compact too and shows an empty compact column, but the section collects diagnostics only from derived.views, which vary mode at the current density. The compact column's missing-base issue should appear with the ladder that evaluates it.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts
- size: function
- cause: diagnostics and ladder evaluate different selections
- confidence: sure

## The offset picker hides an existing ramp-step source
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)
- scenario: Open a rule with from set to gray-200, as exercised by the theme engine's offset tests. The rule derives, but the picker contains only semantic names and renders an unselected placeholder. It should display the existing valid source and allow choosing ramp-step sources.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source options restricted to semantic names
- confidence: sure

## Fractional offset input disables its own editor
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:158 (RuleFields)
- scenario: Replace an offset of 1 with 1.5 in the number field. Typing is clamped by bounds but does not snap to the keyboard increment. The callback writes the fraction, which ruleProblemOf rejects, so the drawer removes the field and asks the user to edit the definition file. The field should reject or normalize the fraction before writing it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: integer increment used in place of integer validation
- confidence: sure

## A valid contrast surface can be marked missing
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:84 (AgainstRow)
- scenario: Open a contrast rule against the component tb-bg from the engine's contrast test. Derive successfully uses the component's color, but the drawer marks tb-bg “No semantic by this name.” The field should accept the valid contrast operand.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: contrast validation checks only semantic names
- confidence: sure

## The drawer omits the mode where a rule failed to produce a token
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:302 (SemanticDrawer)
- scenario: Use a light/dark semantic with an offset that lands on a step in light and runs off the ramp in dark. The layer shows an empty dark cell, but the drawer only iterates cells for modes that emitted a token, so dark disappears from the detail table. It should show dark with no produced value, preserving the mode-by-mode comparison.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: drawer rows derived only from emitted tokens
- confidence: sure

## Cancelling a constraint slider drag keeps the live value
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:101 (ConstraintsPanel)
- scenario: Drag Min contrast in the palette lab, then cancel the pointer interaction. Each live value already called onSet, whose palette lab implementation commits to history and persists the result, and the field has no cancellation callback. The previous gate should be restored on cancel. The same wiring is shared by the other constraint sliders and the categorical ramp editor.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: slider preview routed to the commit callback
- confidence: sure

## The hue gap readout rounds away the active fractional gate
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:81 (ConstraintsPanel)
- scenario: Open the palette lab at its default count of ten and hueFloor of 0.9. The generator enforces 32.4°, while the step-derived readout shows 32°. The degree readout should show the active fractional value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout precision inherited from integer slider step
- confidence: sure

## The scale parameter readout conceals fractional values it accepts
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:54 (ScaleParam)
- scenario: Type a base of 4.5 into a linear spacing scale. The number readout accepts it and the ladder shows the resulting 4.5px first step, but after commit the base readout displays 5 because Base uses an integer track increment. It should display the parameter actually in the definition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: track increment dictates readout precision
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx

<!-- done: 11 findings, files read: 5 -->
