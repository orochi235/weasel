## The variation shelf can restore branches discarded by Undo
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:202 (SemanticDrawer)
- scenario: Start with different light and dark rules, turn off Varies by mode, then undo through the workbench while the drawer is open. Undo restores the varying rule, but the drawer retains the shelved copy and shows both an on and an off switch named Varies by mode. Turning on the off switch writes the already-varying rule into its own former branch, creating a redundant nested variation.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: design
- cause: variation restoration state lives outside draft history
- confidence: sure

## Switching a flat step rule to an incompatible ramp writes an empty step
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)
- scenario: With light and dark modes, give a second ramp step a only in light and step b only in dark. Edit a flat step rule that currently uses a ramp with a shared step. The Ramp picker offers the second ramp, but search.steps correctly returns no step valid in both modes. Choosing the second ramp writes an empty step, breaking the rule in both modes. The picker should withhold that destination for the flat rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ramp options bypass the step viability search
- confidence: sure

## Canceling a scale slider drag leaves the edited scale committed
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)
- scenario: Drag Base away from its original value, then cancel the pointer gesture. Every live input already called the workbench's history.update, so the value stays at the last drag position and the canceled edit enters history. The scale should return to its pre-drag value.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: function
- cause: live slider input uses the commit callback
- confidence: sure

## The scale ladder can show a failing density with no explanation
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:179 (ScalesLayer)
- scenario: Give space a base that only specifies the comfortable branch of a comfortable/compact density axis, leave the workbench on comfortable, and open Scales. The ladder evaluates compact and has blank cells in that column, but the issue list reads only workbench views at comfortable. The missing compact base issue should accompany the compact column the ladder displays.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/scales.ts
- size: function
- cause: ladder and issue list derive different selections
- confidence: sure

## Offset origin picker omits valid ramp steps
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)
- scenario: Open an offset rule starting from gray-200, as exercised by the theme engine's offset tests. The From picker only offers other semantic names, so it cannot select a neighboring gray step or switch back to gray-200 after selecting a semantic. The engine accepts those ramp-step names directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin options are restricted to semantic names
- confidence: sure

## A valid ramp-step contrast surface is flagged as an unknown name
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:84 (AgainstRow)
- scenario: In a Contrast rule against surface, replace surface with an existing solid ramp step such as gray-200. Derive accepts the step token as a contrast surface and uses its color, but Against marks it with “No semantic by this name.” The field should accept a valid token target.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: target validation checks only semantic names
- confidence: sure

## A broken reference leaves the semantic table describing the old rule
- where: apps/theme-editor/src/layers/SemanticsLayer.tsx:33 (SemanticsLayer)
- scenario: Open a reference semantic, commit a misspelled target, and close the drawer. The workbench keeps its last successful derivation. The Rule column then still names the old target, even though reopening the drawer shows the misspelling in the editable draft. The rule summary should describe the draft while derived values can stay at their last successful values.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: rule summaries are built from the last derived definition
- confidence: sure

## Canceling a constraint slider drag leaves the edited gate committed
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:101 (ConstraintsPanel)
- scenario: In Palette Lab drag Min contrast to a different value and cancel the pointer gesture. The live callback has already committed and persisted that gate through PaletteLab's history update, and the panel supplies no cancellation callback. The palette and saved gate should return to their pre-drag values. The same wiring is used by the other sliders and by the categorical ramp gate editor.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: design
- cause: slider previews and commits share one setter
- confidence: sure

## Min contrast silently clamps a typed 8:1 gate to 7:1
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:98 (ConstraintsPanel)
- scenario: Type 8 into Min contrast for a categorical palette on a light surface. The readout uses the slider's maximum as its value bound and commits 7, although the generator can enforce 8 and the definition can already store it. A stricter typed gate should survive the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: track maximum also limits typed values
- confidence: sure

## The default hue gate readout rounds away part of the active threshold
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:81 (ConstraintsPanel)
- scenario: Open Palette Lab with the default ten colors and hueFloor of 0.9. The generator applies 32.4°, but PropertyField derives zero display decimals from the 1° slider step and reports 32°. The readout should show the fractional threshold independently of the drag increment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout precision follows drag increment
- confidence: sure

## Fractional scale parameters are shown as whole numbers
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:56 (ScaleParam)
- scenario: Type a 0.5 Base into a linear scale readout. The open value range stores the fraction, but the default readout rounds to zero decimal places because Base has a slider step of 1. Reopening the scale then displays a different parameter from the one used to generate the ladder.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout precision follows drag increment
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx

<!-- done: 11 findings, files read: 5 -->
