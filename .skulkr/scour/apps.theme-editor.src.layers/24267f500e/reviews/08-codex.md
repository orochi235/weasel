## Undoing a flatten leaves a stale second variation switch that duplicates the rule
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:219 (SemanticDrawer)
- scenario: Open a mode-varying rule, switch variation off, then use the workbench Undo button while the drawer stays open. Undo restores the varying rule but leaves the shelf entry. Turning on the extra off switch inserts the entire restored mode variation inside one of its own mode branches. Undo should restore a single on switch and the original branch structure.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx, apps/theme-editor/src/useLabHistory.ts
- size: design
- cause: shelved branches are outside draft history
- confidence: sure

## Changing a step rule's ramp can write an empty step when the ramp has no usable step
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)
- scenario: A flat step rule is valid and a second ramp has disjoint step names in light and dark. The Ramp picker offers that ramp, but the search requires a single step to land in both modes and returns no steps. Selecting the ramp writes an empty step and breaks derivation. The picker should disable a ramp with no usable step for this rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ramp options ignore the step search
- confidence: sure

## One scale drag can create multiple undo steps
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)
- scenario: Drag an owned scale's Base slider, pause over one value for more than 500 ms, then drag farther and release. The input callback commits both samples through history.update, past the coalescing window. One Undo returns to the intermediate value instead of the pre-drag value. A canceled drag can also add history since the slider's rollback is sent through the same commit callback.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: function
- cause: preview samples use the commit callback
- confidence: sure

## Scale readouts round fractional parameters that the engine still uses
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:56 (ScaleParam)
- scenario: Enter 2.5 as an owned linear scale's Step. The readout accepts and stores the fractional value, which affects the generated ladder. After blur it formats with zero decimal places because the track step is 1, so it shows 3. The readout should retain the precision of the stored parameter independently of the track increment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: display precision follows track step
- confidence: sure

## Offset sources that name ramp steps appear unselected and cannot be picked
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)
- scenario: Open a valid offset rule with from set to gray-200, as exercised by packages/theme/src/engine/semantics.test.ts. The engine resolves that source directly to its ramp position, but the From picker only offers semantic names and displays its placeholder. The editor should show the stored source and allow valid ramp-step sources.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: source options are limited to semantic names
- confidence: sure

## Contrast surfaces from non-semantic tokens are marked invalid
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:84 (AgainstRow)
- scenario: In a contrast rule, enter a known solid ramp token such as gray-200 as an Against value. Derive accepts known solid ramp tokens as contrast surfaces, but the token field reports No semantic by this name. The field should validate the actual surface contract.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: validation checks semantic membership instead of usable surfaces
- confidence: sure

## The drawer omits a mode entirely when its rule produces no token
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:302 (SemanticDrawer)
- scenario: Change the dark branch of a step rule with an audit check to a ramp with no usable step for that branch. The semantics table keeps the dark column and can count its requested check as unmeasured, but the drawer drops the dark row because semanticRows produces cells only for modes with output. The drawer should show the mode with a missing result and its unmeasured check.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: drawer rows are keyed to produced tokens
- confidence: sure

## Typing a fractional color count changes the generator inputs until reload
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:47 (ConstraintsPanel)
- scenario: Type 7.5 in the Palette Lab Colors readout. A typed slider commit clamps to the range without snapping to the track step, so the panel saves 7.5. The generator uses that fractional count for hue spacing while seed array lengths are truncated, and the stored-state reader rounds it to 8 on reload. The field should commit a whole count consistently with the slider track and reload.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the integer track step does not validate typed values
- confidence: sure

## The hue gap readout rounds away fractional degrees used by the generator
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:81 (ConstraintsPanel)
- scenario: Set Colors to 10 with a hue-floor share of 0.6, or type 21.6 directly. The generator uses a 21.6-degree floor, but the readout formats it as 22 because its track steps by one degree. The typed readout should report the floor the generator uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: display precision follows track step
- confidence: sure

## The contrast gate slider silently reduces a typed AAA threshold
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:98 (ConstraintsPanel)
- scenario: Type an 8:1 minimum in the Palette Lab, or edit an owned categorical ramp whose definition declares that gate. The generator can enforce 8, but the typed slider uses its track maximum as the value ceiling and commits 7. The gate should preserve thresholds in the supported contrast range.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: track maximum doubles as a value ceiling
- confidence: sure

## Palette constraint drags can create multiple undo steps
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:48 (ConstraintsPanel)
- scenario: Drag Colors or a continuous gate, pause at an intermediate value for more than 500 ms, then move farther and release. Both callers give onSet a history commit callback, so the live samples before and after the pause land in separate undo entries. One Undo should revert the whole drag. Canceling can also add history because the rollback follows the same path.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: preview samples use the commit callback
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx

<!-- done: 11 findings, files read: 5 -->
