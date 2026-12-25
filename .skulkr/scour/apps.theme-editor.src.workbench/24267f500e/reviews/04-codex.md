## Inspect uses the default mode's token set for every preview pane
- where: apps/theme-editor/src/ThemeWorkbench.tsx:258 (inspect)
- scenario: Define a pin-only token in the dark branch of a mode variation and use it in a preview component's CSS. With light as the default mode, clicking the dark component drops the token from the read list and can report its CSS fallback as a read, even though the dark pane defines the token. The inspector should use the clicked pane's effective token set.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemePreview.tsx
- size: design
- cause: inspection callback loses variant and mode identity
- confidence: sure

## Opening and closing ramp comparison resets the draft preview controls
- where: apps/theme-editor/src/ThemePreview.tsx:74 (ThemePreview)
- scenario: Uncheck the draft preview checkbox, enter text, then click Compare in preview on a ramp with a pin. The draft section changes its React key from Draft to Pinned and recreates its specimens with initial control values. Closing the comparison resets the controls again, making before and after comparisons of the same control state impossible across that toggle.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: design
- cause: display label serves as variant identity
- confidence: sure

## Selecting an invalid draft without a last good preview removes its JSON export
- where: apps/theme-editor/src/ThemeWorkbench.tsx:211 (ThemeWorkbench)
- scenario: Open a stored definition with a dangling reference and no successful derivation in this mount. The early return exposes theme selection, repair and reload/discard, while the draft export action and dialog are unreachable. The definition export can still serialize the draft and should remain available for recovering or editing it externally.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recovery rendering omits draft export
- confidence: likely

## A save that finishes during an invalid edit can strand the browser draft on an obsolete file hash
- where: apps/theme-editor/src/ThemeWorkbench.tsx:162 (ThemeWorkbench)
- scenario: Start saving a valid edit A. While the request is pending, make another valid edit B and then a dangling-reference edit C. B is kept with the old hash. When A finishes, the new base hash reaches React state, but the persistence effect skips its write because C fails to derive. Reload opens B with the old hash, so saving B conflicts with the editor's own save of A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: updating the saved base hash is gated on the current draft deriving
- confidence: sure

## A reference text editor can reappear after undo and redo
- where: apps/theme-editor/src/TokenReference.tsx:35 (TokenReference)
- scenario: Open a reference's text field, change the reference to another valid reference, then invoke workbench history undo while the field still holds focus. The old reference chip renders and removes the field. Its removal need not fire blur, leaving editing set to the newer value. Redo restores that value and the field opens and takes focus again without an Edit press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: value mismatch hides the editor without clearing the edit session
- confidence: likely

## The ramp actions overlook pins that apply only outside the default mode
- where: apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)
- scenario: Give a color ramp an own pin with only a dark branch in a light-default theme. The preview applies the pin in dark, but the ramp has no Compare button and Adopt generated is disabled because every step in the primary view appears unpinned. Both actions operate on the whole ramp and should be available when any displayed mode has an own pin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-ramp actions test only default-mode provenance
- confidence: sure

## The lightness editor hides hue and peak even when a neutral anchor leaves them effective
- where: apps/theme-editor/src/layers/RampsLayer.tsx:71 (LightnessParams)
- scenario: Make a lightness ramp with a white anchor as its only anchor and specify a nonzero peak and a hue. The engine uses those parameters for the unanchored steps, but the editor hides both controls and says the anchor supplies them. The same controls are hidden for an empty anchor map, which supplies neither parameter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor presence is treated as chromatic anchor coverage
- confidence: sure

## The gate explanation runs the generator with anchors that derive discards
- where: apps/theme-editor/src/layers/RampsLayer.tsx:118 (GatesEditor)
- scenario: Open an owned categorical ramp whose definition lists more anchors than steps and whose retained anchors violate a gate. Derive slices the list to the number of steps. The explanation passes every anchor to generate, which takes its excess-anchor fallback instead of running the same search as derive, and can attribute the infeasibility to the wrong gates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explanation bypasses categoricalRamp's anchor truncation
- confidence: sure

## Inspector links cannot reveal tokens in a collapsed TokenPanel section
- where: apps/theme-editor/src/TokenLayer.tsx:64 (TokenLayer)
- scenario: Fold the color section on the Components layer and click a component color token in the inspector's Tokens read list. TokenPanel unmounts the section's rows and swatches when folded, so the label query finds nothing and the token stays hidden. The jump should open its section before scrolling to the token.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: scroll lookup only sees mounted rows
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

<!-- done: 9 findings, files read: 9 -->
