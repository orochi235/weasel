## Reference text editing reopens when a later history step restores the original value
- where: apps/theme-editor/src/TokenReference.tsx:36 (TokenReference)
- scenario: Open a reference with Edit, then use undo to change the preference while the field is focused. The value mismatch hides the editor, but leaves its editing state intact. Redo back to the original value and the field reopens and takes focus, although the external change was supposed to end the edit.
- evidence: read
- severity: low
- size: function
- cause: hidden editing state survives an external value change
- confidence: sure

## Editing an inherited varying token replaces its value across all selections
- where: apps/theme-editor/src/TokenLayer.tsx:40 (withChange)
- scenario: A parent defines the dark and light branches of a component token or standalone pin. In the child, edit the row showing the dark value. Because the child has no own pin, writeAt writes a scalar pin that overrides both branches. The row's selection-specific edit should preserve the light value.
- evidence: read
- severity: medium
- size: function
- cause: branch structure taken only from the draft's own pin
- confidence: sure

## Reset in Components offers to remove inherited pins that it cannot remove
- where: apps/theme-editor/src/TokenLayer.tsx:42 (withChange)
- scenario: Open Components in a child theme where a parent pin overrides a generated component token. The row displays Reset because layerEntries sees pinned provenance and a generated value. Clicking it tries to remove the pin from the child, where it does not exist, and silently does nothing.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/entries.ts
- size: function
- cause: reset availability ignores pin ownership
- confidence: sure

## Save completion can leave the just-saved draft bound to an obsolete base hash
- where: apps/theme-editor/src/ThemeWorkbench.tsx:235 (save)
- scenario: Edit theme A, click Save, then select B before the put resolves. A unmounts with the old base hash in browser storage. The response updates the parent's disk snapshot through onSaved, but the unmounted workbench cannot run the effect that clears or rebases its stored draft. Return to A, make another edit, and Save conflicts with the file this editor just wrote.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeEditor.tsx, apps/theme-editor/src/theme/draftStorage.ts
- size: design
- cause: save reconciliation depends on the originating workbench staying mounted
- confidence: sure

## Inspect uses default-mode token existence even in the other mode's pane
- where: apps/theme-editor/src/ThemeWorkbench.tsx:258 (inspect)
- scenario: In a theme whose slider track height token exists only in light mode, inspect the slider in the light pane while dark is default. The token is filtered out because it is absent from the dark result, and the wrong existence check can also make inspection follow a fallback the light pane never uses.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePreview.tsx
- size: function
- cause: clicked pane's variant and mode are ignored
- confidence: sure

## Pinning a ramp step in one density freezes that color in other densities
- where: apps/theme-editor/src/layers/RampsLayer.tsx:187 (pinOf)
- scenario: Give a lightness ramp a density-dependent hue or seed. In compact density, use Pin on a step, then change to comfortable. The new pin contains compact colors for every mode, or a compact scalar if the modes agree, so comfortable's preview changes even though the user pinned the displayed colors.
- evidence: read
- severity: medium
- size: design
- cause: recorded pin varies only by mode
- confidence: sure

## A light-only ramp pin cannot be compared or adopted
- where: apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)
- scenario: On a theme with dark default, give a ramp step a draft pin with only a light branch. The light preview uses the pin, but Compare in preview stays hidden and Adopt generated stays disabled because the default-mode step is unpinned. Adopt would remove that pin if enabled.
- evidence: read
- severity: medium
- size: function
- cause: action availability uses only default-mode pin provenance
- confidence: sure

## Unpinning a ramp step deletes other mode branches
- where: apps/theme-editor/src/layers/RampsLayer.tsx:192 (togglePin)
- scenario: Give a step different dark and light pin values. Click Unpin next to the color shown for default dark. The whole pin entry is removed, changing the light preview too, while Reset on the same token in Pins removes only the shown branch.
- evidence: read
- severity: medium
- size: function
- cause: row unpin deletes the full entry instead of the displayed branch
- confidence: sure

## Gate controls and diagnostics use the union of steps across selections
- where: apps/theme-editor/src/layers/RampsLayer.tsx:117 (GatesEditor)
- scenario: Give a categorical ramp three named steps in dark and three differently named steps in light. The gate controls and diagnostic generator use six steps, although derivation uses three for either mode. An infeasible-mode report can therefore be accompanied by unmet gates computed for a palette the engine never requested.
- evidence: read
- severity: medium
- size: function
- cause: declaredSteps enumerates every selection instead of the diagnosed one
- confidence: sure

## History fitting drops another undo step when comma removal already brought it under budget
- where: apps/theme-editor/src/historyStorage.ts:63 (fitted)
- scenario: Accumulate large whole-theme undo steps until removing the oldest step puts the serialized history exactly at the budget. The running estimate subtracts the step but omits its removed comma. If increasing the dropped counter and updating the floor leave the metadata length unchanged, the estimate stays one character over and drops another undo step.
- evidence: read
- severity: low
- size: function
- cause: estimate is used to decide whether to cut before checking the actual size
- confidence: sure

## Start and stop of comparison reset the interactive draft specimen
- where: apps/theme-editor/src/ThemePreview.tsx:74 (ThemePreview)
- scenario: Configure the Draft specimen by turning off its switch, changing its input text, or moving its slider. Click Compare in preview to see that configuration with and without pins. The same draft theme is now labeled Pinned, so its section key changes and React remounts all of the draft controls at their defaults. Turning comparison off remounts them again.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: function
- cause: display label is used as variant identity
- confidence: sure

## The ramp unpin button treats an inherited branch as an own pin
- where: apps/theme-editor/src/layers/RampsLayer.tsx:182 (RampsLayer)
- scenario: A parent pins a step in dark, and its child pins the same step only in light. In dark, mergeChain fills the absent branch from the parent. The child still enables Unpin because the name exists in its own pin map. Clicking deletes the child's light pin and leaves the displayed dark pin in place.
- evidence: read
- severity: medium
- size: function
- cause: ownership checked by token name instead of selected branch
- confidence: sure

## Files read

apps/theme-editor/src/ThemePreview.tsx
apps/theme-editor/src/ThemeWorkbench.tsx
apps/theme-editor/src/TokenLayer.tsx
apps/theme-editor/src/TokenReference.tsx
apps/theme-editor/src/app.css
apps/theme-editor/src/historyStorage.ts
apps/theme-editor/src/icons.gen.ts
apps/theme-editor/src/labTestSetup.ts
apps/theme-editor/src/layers/RampsLayer.tsx

<!-- done: 12 findings, files read: 9 -->
