## Switching themes during a save leaves the saved draft with its old base hash
- where: apps/theme-editor/src/ThemeWorkbench.tsx:235 (save)
- scenario: Edit a theme, click Save, and pick another theme before the request completes. The disk save and onSaved succeed, but the workbench holding the only code that would reconcile the browser draft has unmounted. Reopen the theme and edit it again. The next save conflicts against the hash from before the successful save.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx, apps/theme-editor/src/ThemeEditor.tsx
- size: function
- cause: save completion depends on mounted component state
- confidence: sure

## Inspecting a secondary mode misses tokens unique to that mode
- where: apps/theme-editor/src/ThemeWorkbench.tsx:258 (inspect)
- scenario: Use a theme that defines a component token only in its dark branch, then inspect the component in the dark preview while light is the default. The inspector checks existence against the light result, so it omits the token the dark component reads.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx, apps/theme-editor/src/ThemePreview.tsx
- size: function
- cause: inspection always uses the primary derivation
- confidence: sure

## Unpinning a ramp step deletes its overrides in every axis branch
- where: apps/theme-editor/src/layers/RampsLayer.tsx:192 (togglePin)
- scenario: Open a ramp step with different authored pins in light and dark and click Unpin on the row showing the default mode. The entire pin is removed, including the dark override. Reset in TokenLayer only clears the branch for the displayed value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unpin removes the pin entry instead of its displayed leaf
- confidence: sure

## A ramp pinned only in a secondary mode cannot be compared or adopted
- where: apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)
- scenario: Open a theme with a ramp step pinned in dark only and light as the default. Compare is hidden and Adopt generated is disabled even though adopting would remove the draft's dark pin and the preview has a dark pane to compare.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-ramp actions rely on primary-mode pin visibility
- confidence: sure

## Components offers a reset that cannot remove an inherited pin
- where: apps/theme-editor/src/TokenLayer.tsx:43 (withChange)
- scenario: Open a child theme that inherits a component token and its override from a parent. The Components row offers Reset because the derived provenance has a generated value. Clicking it finds no draft-local pin to remove and leaves the displayed override intact.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/entries.ts
- size: line
- cause: reset affordance checks derivation provenance without checking pin ownership
- confidence: sure

## Undo followed by redo can reopen an unfocused token reference editor
- where: apps/theme-editor/src/TokenReference.tsx:33 (TokenReference)
- scenario: Open a reference as text, change it to another reference, then undo while the field is still focused. The value mismatch closes and unmounts the input while retaining the editing marker. Redo returns to the marker's value, reopens the input and focuses it even though the user did not click Edit again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: external value change hides the editor without clearing its editing state
- confidence: sure

## History fitting can drop undo steps before measuring an already fitting snapshot
- where: apps/theme-editor/src/historyStorage.ts:56 (fitted)
- scenario: Keep enough theme edits to exceed the storage budget by roughly the size of two old entries. After dropping the first, the estimate still includes its separator and may miss that the actual snapshot now fits. The next pass drops an extra undo entry even though the requested budget already permits it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pruning continues on an overestimate of the serialized length
- confidence: likely

## The generated comparison remains active after its last pin is removed
- where: apps/theme-editor/src/ThemeWorkbench.tsx:203 (generatedTheme)
- scenario: Compare a ramp with one local pin, then adopt the generated ramp. The workbench still shows two copies labeled Pinned and Generated. Undoing to a state before the first pin has the same effect. Once the comparison has no local pin to remove, the preview should return to its single draft variant.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison is keyed only by the last focused ramp
- confidence: sure

## Inspect mode lets the keyboard change the preview slider without inspecting it
- where: apps/theme-editor/src/ThemePreview.tsx:86 (ThemePreview)
- scenario: Turn on Inspect, tab to a preview slider thumb, then press an arrow key. The slider handles the key and changes its value, while the inspector receives no target. Mouse interaction with that same control is intercepted for inspection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inspection intercepts pointer and click events only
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
