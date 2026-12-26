## An unmatched stencil key starts a search that blocks subsequent activation
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:75 (StencilPalette.onKeyDown)
- scenario: With Note focused, type an unmatched letter such as X, then quickly type R or press Space. X is passed through but stored as a search prefix, so R searches for XR and fails to focus Risk, while Space extends the nonexistent search instead of inserting Note.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: typeahead buffer updated before deciding whether the palette accepted the key
- confidence: sure

## Canceling a stencil carry can suppress a different pointer's click
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette.press)
- scenario: With two touches already down, cancel the current carry with Escape and lift that finger outside the palette, where its release need not produce a click. Lift the other finger for a tap before the suppression expires. The window-wide listener can consume that tap's click even though it belongs to another pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: click suppression scoped to the window instead of the canceled pointer
- confidence: likely

## An Escape release watcher survives palette teardown
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette.press)
- scenario: Start a stencil carry, press Escape, then unmount the palette before releasing the pointer. The cleanup cancels only carries in the live set, but Escape already removed this carry and started a new document-level session. That session can still suppress a click in the replacement UI when the pointer is released.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement pointer session omitted from effect cleanup
- confidence: sure

## The command palette offers an action that only opens itself
- where: apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx:22 (CommandDialogs)
- scenario: Open Commands, search for Commands, and activate the Commands result. Its immediate action is listed alongside usable commands, but running it closes the palette and schedules reopening the same palette. The opener should be unavailable from inside the dialog it opens.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the palette opener is eligible in its own action list
- confidence: sure

## The sidebar can be resized narrower than its overview canvas
- where: apps/guide-stoat/src/steps/32-editor/Panels.tsx:39 (Panels)
- scenario: Drag Resize panels down to its allowed 200 px minimum. The overview passed by Stoat is a fixed 240 px canvas, so the sidebar introduces horizontal overflow and the rightmost part of the overview is outside its visible area. The supported resize range should keep the overview visible at the narrow end.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/prefs.ts, apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: line
- cause: independent sidebar minimum and overview width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 5 findings, files read: 5 -->
