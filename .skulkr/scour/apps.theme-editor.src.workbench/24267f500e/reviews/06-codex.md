## Editing an inherited axis-varying token replaces its other variants
- where: apps/theme-editor/src/TokenLayer.tsx:40 (withChange)
- scenario: In a child theme with no local pin, edit a component token inherited as a light/dark variation. The write has no local branch structure to preserve, so it emits a scalar pin and both preview modes take the edited value. The edit should preserve the inherited variant in the other mode.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts
- size: design
- cause: branch structure comes only from local pins
- confidence: sure

## Preview inspection resolves every pane against the default mode's token set
- where: apps/theme-editor/src/ThemeWorkbench.tsx:258 (inspect)
- scenario: Preview a definition with a dark-only pin and a component declaration with a fallback for that token. Clicking the dark specimen traces the fallback and drops the dark-only token if light is the default. The inspection should use the token set of the clicked pane, also accounting for the generated variant when comparing ramps.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePreview.tsx, apps/theme-editor/src/theme/draft.ts
- size: function
- cause: inspection always uses the primary derivation
- confidence: sure

## A successful save can leave an older draft ready to reopen
- where: apps/theme-editor/src/ThemeWorkbench.tsx:162 (ThemeWorkbench)
- scenario: Edit and save a theme, then change themes or reload after the browser refuses to remove the old draft. The clean-state effect ignores the result of clearDraft, so the editor reports success while the old draft and its pre-save hash can still be restored. Cleanup failure should be handled so the old snapshot does not silently reopen.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/ThemeEditor.tsx
- size: function
- cause: ignored draft-removal result
- confidence: likely

## Canceling a token slider drag leaves an override behind
- where: apps/theme-editor/src/TokenLayer.tsx:91 (TokenLayer)
- scenario: Drag a generated component length in the token panel and press Escape before release. The panel previews the starting text again, but the shared write callback saves that text as a pin. The component now stops following its generator even though the edit was canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transient input writes directly to draft history
- confidence: sure

## Undo and redo can reopen and focus the reference text editor
- where: apps/theme-editor/src/TokenReference.tsx:33 (TokenReference)
- scenario: Enter text editing on a token reference and change it to another reference. An external undo changes the value and hides the field. Redo restores the value stored in editing, so the field opens and grabs focus even though the user did not invoke Edit again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: external changes hide the field without clearing editing state
- confidence: sure

## Comparing a ramp can remount the existing preview specimens
- where: apps/theme-editor/src/ThemeWorkbench.tsx:266 (ThemeWorkbench)
- scenario: Toggle the Switch or type into the sunken field in the draft pane and then enable Compare in preview. Renaming that variant from Draft to Pinned changes its React key in ThemePreview. The original specimen reinitializes, losing the state the user wanted to compare. Turning comparison off resets it again.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/ThemePreview.tsx
- size: function
- cause: mutable display label used as identity
- confidence: sure

## Comparing a ramp can throw outside the derivation error handler
- where: apps/theme-editor/src/ThemeWorkbench.tsx:203 (ThemeWorkbench)
- scenario: Open a draft where a ramp parameter fails validation and an authored pin supplies a missing step referenced by a component. The pinned draft can bake with issues. Compare removes the pin, so baking the generated variant can throw on the now-dangling reference and take down the workbench. The editor should report that this comparison cannot be generated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated variant baked outside the error boundary used for draft derivation
- confidence: likely

## Changing themes during a save can restore the saved edit as a conflicting draft
- where: apps/theme-editor/src/ThemeWorkbench.tsx:235 (save)
- scenario: Edit a theme, start a save, and switch themes while its PUT is pending. The outgoing workbench unmounts. On success the parent receives the new hash, but the unmounted workbench cannot run its clean-state effect to remove the persisted draft. Switching back restores the old base hash and the saved definition as a dirty draft, so another save conflicts.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeEditor.tsx
- size: design
- cause: save completion depends on a mounted draft effect
- confidence: sure

## Pinning a ramp step freezes colors across other axes
- where: apps/theme-editor/src/layers/RampsLayer.tsx:187 (pinOf)
- scenario: A ramp's hue varies by a non-mode axis. At one axis value, click Pin on a step and then select the other axis value. The new pin is a scalar or varies only by mode, so the other selection takes the first selection's color instead of retaining its own rendered color.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/draft.ts
- size: design
- cause: pin snapshots sample only mode
- confidence: sure

## Pinning a step can overwrite its existing dark-only pin
- where: apps/theme-editor/src/layers/RampsLayer.tsx:192 (togglePin)
- scenario: Open a theme with a dark-only reference pin on a step. The light default marks the step unpinned. Click Pin in the light ramp table. The handler replaces the entire pin with color snapshots, turning the existing dark reference into a constant and losing its metadata. Pinning the light step should preserve the authored dark branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin toggle replaces the whole entry based on the primary view
- confidence: sure

## Ramp comparison and adoption miss non-default-mode pins
- where: apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)
- scenario: A ramp has an own pin only in dark mode while light is the default. The workbench shows a dark preview, but Compare is absent and Adopt is disabled because the primary steps are unpinned. Both actions operate on the complete ramp and should be available for the dark pin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all-mode actions gated by primary-mode pin state
- confidence: sure

## Gate diagnostics can evaluate anchors that derivation left out
- where: apps/theme-editor/src/layers/RampsLayer.tsx:123 (GatesEditor)
- scenario: An own categorical ramp with three steps has four anchors and unmet gates. Derivation reports the extra anchor and generates with the first three. The gates editor reruns the generator with all four and uses that result to explain the failure, so the explanation can describe a different arrangement from the preview.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/ramps.ts
- size: function
- cause: diagnostic regeneration bypasses derive's anchor truncation
- confidence: sure

## A standalone pin hides generated comparisons for other steps in the same ramp
- where: apps/theme-editor/src/layers/RampsLayer.tsx:262 (RampsLayer)
- scenario: A ramp declares steps that vary by mode. Give one step a local pin where that step is absent from generation and give another step a pin over its generated color. When both appear in the primary table, a standalone authored step can make the whole table suppress the generated row, including the other step's available comparison.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts
- size: function
- cause: row visibility depends on any authored step
- confidence: likely

## Editing a hex shorthand surface is unavailable
- where: apps/theme-editor/src/layers/RampsLayer.tsx:145 (GatesEditor)
- scenario: Set a categorical ramp's surface gate to an opaque shorthand such as #fff. Derivation normalizes it via solidHex, but the gate editor treats it as display-only because it checks the raw string against HEX6. The color field should let the user change this valid literal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gate editability uses a narrower color syntax than derivation
- confidence: sure

## Inspect mode still lets the keyboard edit preview controls
- where: apps/theme-editor/src/ThemePreview.tsx:86 (ThemePreview)
- scenario: Turn on Inspect, tab to the preview's slider and press an arrow key, or tab to the sunken text field and type. The pointer and click capture handlers do not intercept those input paths, so the specimen changes while Inspect is active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inspect interception covers pointer and click events only
- confidence: sure

## Gate diagnostics use the union of steps across selections as the palette size
- where: apps/theme-editor/src/layers/RampsLayer.tsx:117 (GatesEditor)
- scenario: A categorical ramp declares three light steps and three differently named dark steps. When a mode fails a gate, the editor regenerates with six colors because declaredSteps returns the union. Its unmet-gate explanation and fixed count can disagree with either three-color palette actually derived.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union of step names used as a per-selection count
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

<!-- done: 16 findings, files read: 9 -->
