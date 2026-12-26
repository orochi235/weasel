## Opening a Weasel document can install data Stoat cannot render
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:36 (openFromFile)
- scenario: Choose a valid Weasel scene document from another consumer whose marks have null data. The generic decoder checks the scene envelope and structure, then casts to StoatData. Open installs the scene and reports success, but Stoat's node painters dereference node.data.role during rendering. Open should reject incompatible data before replacing the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: unchecked app data at the file boundary
- confidence: sure

## The color slider announces the old swatch while previewing a new one
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:25 (StartColor)
- scenario: Drag Start from the blue swatch to purple and hold before releasing. The slider's live thumb value changes and the canvas previews purple, but the thumb's aria-valuetext still names blue. The slider edit copies the thumb and replaces only its numeric value, while StartColor derives the text from stored scene data that only changes on release. The accessible value should describe the swatch currently previewed.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/StartColor.tsx
- size: function
- cause: accessible value text derived from committed fill
- confidence: sure

## Unmatched inputs can erase the dispatch log's last matching records
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:87 (DispatchLog)
- scenario: Click a box, then hold an unbound letter key while the main canvas owns keys. The keyboard channel sends key and keyHeld dispatches even on repeat, and once 200 unmatched entries push the click out of the raw trace ring, the log forgets it even though no newer matching record came in. The filter should still omit unmatched inputs, and the last five matching records should stay until another matching record displaces them.
- evidence: read
- severity: low
- size: design
- cause: filtering only after eviction from the raw trace ring
- confidence: sure

## Files read

apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/14-drags/DispatchLog.tsx
apps/guide-stoat/src/steps/14-drags/StartColor.tsx
apps/guide-stoat/src/steps/14-drags/Stoat.css
apps/guide-stoat/src/steps/14-drags/Stoat.tsx
apps/guide-stoat/src/steps/14-drags/bindings.ts
apps/guide-stoat/src/steps/14-drags/commands.ts
apps/guide-stoat/src/steps/14-drags/edits.ts
apps/guide-stoat/src/steps/14-drags/file.ts
apps/guide-stoat/src/steps/14-drags/move.ts
apps/guide-stoat/src/steps/15-keys/ActionButton.tsx
apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
<!-- done: 3 findings, files read: 18 -->
