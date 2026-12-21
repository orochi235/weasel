## Turning off variation can leave the rule varying
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:190 (SemanticDrawer)
- scenario: Edit a mode-varying rule whose dark branch itself varies by density, select dark, and turn off “Varies by mode” → the density wrapper becomes the top-level rule, so the switch stays on with a different label. Turning it off again overwrites the saved mode branches with the density branches, so enabling variation cannot recover the original mode rules through the switch.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: design
- cause: flattening assumes every selected branch is a leaf
- confidence: sure

## The rule-kind picker offers choices that silently write a different rule
- where: apps/theme-editor/src/layers/SemanticDrawer.tsx:225 (SemanticDrawer)
- scenario: Open the only semantic in a theme with a gray ramp and choose Contrast or Offset → the picker offers each choice, but defaultRule receives no other semantics and writes a Step rule, potentially replacing the current value. The unavailable choices should be disabled or explained before writing.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: picker options ignore rule prerequisites
- confidence: sure

## An unmeasured contrast check makes a measured passing ratio display as a failure
- where: apps/theme-editor/src/layers/SemanticsLayer.tsx:22 (contrastText)
- scenario: A semantic has one check measuring 5 against a minimum of 4.5 and another check against a non-solid value → the summary prints “5.00 of 4.5 fail, 1 unmeasured”. The displayed ratio cleared its minimum and the other check is unknown.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: aggregate pass flag used as the individual ratio verdict
- confidence: sure

## The hue-gap readout interprets typed degrees as a share
- where: apps/theme-editor/src/palette/ConstraintsPanel.tsx:78 (ConstraintsPanel)
- scenario: With 12 colors, type 15 in the editable Min hue gap readout labeled in degrees → the generic number editor parses 15 as the raw share and clamps it to 1, yielding 30°. The same readout displays a share of 0.5 as 15°, so entering that displayed number should set a share of 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: share-to-degree conversion applied only on display
- confidence: sure

## Scale sliders prevent entering valid values beyond the current track
- where: apps/theme-editor/src/layers/ScalesLayer.tsx:51 (ScaleParam)
- scenario: The scale tests include an editable tracking scale with base and step both -1. Enter -2 for either field → the readout clamps the entry to its current minimum of -1 even though the engine supports -2. The track widens for negative values already in the definition, but entering one through this editor cannot extend it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track endpoints also constrain typed values
- confidence: sure

## The semantic editor offers ramp steps that do not exist in the edited mode
- where: apps/theme-editor/src/layers/SemanticsLayer.tsx:31 (SemanticsLayer)
- scenario: A ramp declares steps [500, 700] in light and [500, 300] in dark. Edit the light branch of a semantic that uses step 500 → the picker offers 300 and writes it into the light rule even though that step only exists in dark. The ramp-switch path also uses the union when deciding whether to preserve a step.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: union of steps across axis choices used as branch-specific choices
- confidence: sure

## Files read

apps/theme-editor/src/layers/ScalesLayer.tsx
apps/theme-editor/src/layers/SemanticDrawer.tsx
apps/theme-editor/src/layers/SemanticsLayer.tsx
apps/theme-editor/src/main.tsx
apps/theme-editor/src/palette/ConstraintsPanel.tsx

<!-- done: 6 findings, files read: 5 -->
