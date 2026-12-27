## An undone scale edit loses its place in redo when a later drag is canceled
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:59 (ScaleParam)
- scenario: Edit an owned spacing scale's Step, undo, then drag the slider and press Escape. The slider sends previews to history.update. Its rollback can restore the starting number, but history has already recorded a new edit and retired the previous redo path. A canceled drag should leave undo and redo as they were.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: design
- cause: drag previews commit directly to history
- confidence: sure

## Palette constraint previews enter history before the drag is committed
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:48 (ConstraintsPanel)
- scenario: Drag Colors in Palette Lab or Min contrast in an owned categorical ramp, pause for more than 500 ms, then press Escape. Both callers save onInput through history.update. Even when the control restores the starting number through onInput, the rollback becomes another history edit. Undo can bring the canceled value back.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/layers/RampsLayer.tsx
- size: design
- cause: drag previews commit directly to history
- confidence: sure

## Undoing a flatten leaves a stale variation restore control
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:227 (SemanticDrawer)
- scenario: Open a mode-varying rule, turn Varies by mode off, and undo while the drawer stays open. Undo restores the varying rule, but the local shelf still holds the same variation, and the drawer renders both a checked and an unchecked Varies by mode. Clicking the unchecked one inserts the entire restored rule into one of its own mode branches.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: variation shelf lives outside draft history
- confidence: sure

## Changing a step rule's ramp can write an empty step
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:171 (RuleFields)
- scenario: Edit a flat step rule and select a ramp whose light and dark variants have disjoint step names. The ramp picker includes it even though search.steps returns no usable step, so the edit writes step: '' and the semantic stops resolving. The ramp choice should only be actionable when the drawer can write a usable step rule for it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: ramp options ignore step viability
- confidence: sure

## The offset source picker hides valid ramp-step targets
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:155 (RuleFields)
- scenario: Open a semantic with the engine-tested rule { from: 'gray-200', offset: 1, dir: 'darker' }. It resolves against gray-200, but the From picker shows its placeholder because gray-200 is a generated token and its options contain only semantic names. The picker should show the stored source and let the user select valid direct ramp sources.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset sources restricted to semantic names
- confidence: sure

## Against marks valid direct color tokens as invalid
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:84 (AgainstRow)
- scenario: Enter gray-200 from a generated gray ramp as the surface for a contrast rule. The engine looks up its solid color and can measure contrast, but the field marks it as a problem because no semantic has that name. A valid surface token should pass the field's validation.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: surface validation only checks semantic names
- confidence: sure

## The result drawer omits modes where a rule failed to produce a token
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:302 (SemanticDrawer)
- scenario: Open a mode-varying rule with a working dark branch and no light branch. The Semantics table includes a light column with a dash, but the drawer's result table omits light entirely because semanticRows only builds cells for modes with tokens. The missing output should be visible in the rule's per-mode results.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: result rows driven by produced cells
- confidence: sure

## Min hue gap readout rounds away fractional degrees the generator uses
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:78 (ConstraintsPanel)
- scenario: Open the ten-step categorical ramp with hueFloor 0.6 used in RampsLayer.test.tsx. The generator and track use 21.6°, while the visible editable readout displays 22° because PropertyField defaults the display precision to the integer slider step. The readout should show 21.6°.
- evidence: read
- severity: low
- fix:
- size: line
- cause: display precision tied to drag increment
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx
<!-- done: 8 findings, files read: 5 -->
