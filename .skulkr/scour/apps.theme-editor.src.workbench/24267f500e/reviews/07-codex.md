## Reset on an inherited component override does nothing
- where: apps/theme-editor/src/TokenLayer.tsx:43 (withChange)
- scenario: Open Components in a child theme where an inherited pin overrides a generated component token. layerEntries marks the row overridden and offers Reset, but removePin sees no own pin and leaves the value unchanged. The row should offer reset only when the active definition can perform it.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/entries.ts
- size: line
- cause: reset availability uses resolved provenance without checking pin ownership
- confidence: sure

## A text edit reopens after an undo followed by redo
- where: apps/theme-editor/src/TokenReference.tsx:33 (TokenReference)
- scenario: Click Edit on a reference, make a text edit that still names a CSS property, and undo it while focus is in the field. The field unmounts when its value differs and the edit session remains in state. Redo returns to the remembered value and automatically opens and focuses the field again. An external change should end the session.
- evidence: read
- severity: low
- size: line
- cause: external value changes hide the editor without clearing edit state
- confidence: sure

## Completing a save after switching themes leaves the saved draft marked as conflicting
- where: apps/theme-editor/src/ThemeWorkbench.tsx:240 (save)
- scenario: Edit an existing theme, let its browser draft persist, click Save and select another theme before the request resolves. The successful response updates the parent's stored definition via onSaved, but the unmounted workbench cannot run the persistence effect to clear or rebase the browser draft. Reopening the theme loads the old baseHash, and the editor marks the already saved definition as clean because it matches the file. The next edit and save then conflict against the editor's own earlier save.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeEditor.tsx, apps/theme-editor/src/theme/draftStorage.ts
- size: design
- cause: save acknowledgement only reconciles draft storage through mounted state
- confidence: sure

## Inspect resolves every pane against the default-mode draft tokens
- where: apps/theme-editor/src/ThemeWorkbench.tsx:259 (inspect)
- scenario: Inspect a light-pane component whose optional token exists only in light mode. The CSS walker is told that the token is absent because the editor checks the dark primary result, so it reports the fallback or drops the token. A generated comparison pane similarly uses the pinned draft's token set. Inspection and the jump target should use the clicked pane's variant and selection.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePreview.tsx
- size: function
- cause: pane identity is discarded before token lookup
- confidence: sure

## Pinning a ramp step creates that step in modes where the ramp omits it
- where: apps/theme-editor/src/layers/RampsLayer.tsx:185 (hexIn)
- scenario: Open a ramp with steps varying by mode, such as the gray ramp in the derive tests with dark steps 50 and 900 and light step 50 only. With dark as primary, click Pin gray-900. The missing light token falls back to the dark swatch, so the pin also emits gray-900 in light. Freezing a generated color should preserve the absence of that step in light.
- evidence: read
- severity: medium
- size: function
- cause: missing mode value is replaced by the primary swatch
- confidence: sure

## Ramp pin actions overlook overrides outside the primary mode
- where: apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)
- scenario: Open a theme with dark as default and a light-only pin on a generated gray step. The workbench derives the pinned light view, but the ramp disables Adopt generated and hides Compare in preview because its dark steps are unpinned. Clicking the dark row's Pin also replaces the existing light-only entry. Ramp-wide actions should find owned pins across modes and a step edit should preserve the existing light branch.
- evidence: read
- severity: medium
- size: function
- cause: pin ownership and availability are inferred solely from primary-mode provenance
- confidence: sure

## An inherited branch is treated as an editable own pin
- where: apps/theme-editor/src/TokenLayer.tsx:41 (withChange)
- scenario: A child owns a light branch for a pin and inherits the dark branch from its parent through mergeChain. In the default dark view the Pins panel shows Reset because the token is pinned and the child holds a pin entry. Reset calls clearAt on the child entry and returns it unchanged because it has no dark branch. Availability should reflect the active branch's ownership.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/entries.ts
- size: function
- cause: token-level ownership substitutes for branch-level ownership
- confidence: sure

## Toggling comparison resets the pinned specimen's controls
- where: apps/theme-editor/src/ThemePreview.tsx:74 (ThemePreview)
- scenario: Change the draft specimen's slider, alignment, or text, then click Compare in preview for a ramp with own pins. The same draft occupies the pinned pane, but its section key changes from Draft to Pinned, which remounts the specimen with default control values. Turning comparison off remounts it again. The edited specimen should survive adding or removing a sibling comparison pane.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: line
- cause: display caption doubles as specimen identity
- confidence: sure

## Categorical gate diagnostics generate a palette with the union of mode step counts
- where: apps/theme-editor/src/layers/RampsLayer.tsx:117 (GatesEditor)
- scenario: Give an owned categorical ramp mode-specific steps, for example three dark steps and four different light steps. If a mode reports infeasible, the editor computes its diagnostics with seven steps from declaredSteps and with no failing selection. The gate panel can show unmet gates for a palette the engine never generated or miss the failing gate. Use the concrete failing selection and the step count derived there.
- evidence: read
- severity: low
- size: function
- cause: union of declared steps is used as a selection-specific generator count
- confidence: sure

## A neutral anchor hides parameters the ramp generator still uses
- where: apps/theme-editor/src/layers/RampsLayer.tsx:75 (LightnessParams)
- scenario: Edit an owned ramp with only a neutral anchor, such as white at one step, and explicit hue and chroma peak on the walk. The engine uses those parameters for the unanchored colors when it finds no chromatic anchor. The panel hides both sliders and tells the user their values come from the anchor.
- evidence: read
- severity: medium
- size: function
- cause: anchor presence is mistaken for a chromatic override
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

<!-- done: 10 findings, files read: 9 -->
