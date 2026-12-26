## Chapter 13 can replace the open document with a box it cannot render
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:36 (openFromFile)
- scenario: Save a Stoat file, then remove Start's `fill` while editing the JSON by hand and open it. The generic decoder checks the envelope and scene structure, leaving node data unchecked. The load replaces the live document, then `colorIndexOf` reads `data.fill.paint` and throws during rendering. Open should report the invalid box and preserve the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## Chapter 13's color slider announces the previous swatch during a preview
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:25 (StartColor)
- scenario: Drag Start's color from blue to yellow and hold the pointer. The fill override and the slider's numeric draft show yellow, but the thumb's `aria-valuetext` still says `#9ecae1`. The slider copies the thumb metadata when changing its draft value, and the application derives the text solely from the committed color.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/StartColor.tsx
- size: function
- cause: spoken value derived from committed color during preview
- confidence: sure

## Chapter 14 can replace the open document with a box it cannot render
- where: apps/guide-stoat/src/steps/14-drags/file.ts:36 (openFromFile)
- scenario: Save a Stoat file, remove Start's `fill` in a JSON editor, and reopen it. Node data is unchecked by the envelope decoder, so the load replaces the live document before `colorIndexOf` throws on `data.fill.paint`. Open should report the invalid box while the current document is still intact.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/file.ts
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## Chapter 14's color slider announces the previous swatch during a preview
- where: apps/guide-stoat/src/steps/14-drags/StartColor.tsx:19 (StartColor)
- scenario: Drag Start's color from blue to yellow and pause before release. The fill and thumb position preview yellow, but the thumb retains blue's `aria-valuetext` because its metadata is copied into the slider's draft and the label is derived only from stored data.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
- size: function
- cause: spoken value derived from committed color during preview
- confidence: sure

## Chapter 14's dispatch log grows wider than the canvas
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:98 (.stoat-dispatches)
- scenario: Open Stoat in a 1200px-wide frame with the default 260px sidebar. The stage caps itself at 560px, while the log stretches across the entire remaining main column. A wide candidate grid is therefore given a scroll area wider than the canvas, although the stylesheet specifies that the log should stay within the canvas width. The same mismatch occurs when the panels stack and the main column has more room than the stage.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stage width cap absent from the stretching log
- confidence: sure

## Chapter 15's log loses recent matches after unrelated key input
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:87 (DispatchLog)
- scenario: Click Start and then hold an unbound key such as Q on the active canvas until it repeats about 100 times. Each keydown can push both an unmatched key and key-held record into the 200-entry trace ring. The selector filters only after reading that ring, so it eventually shows an empty log even though Start's click is still the latest matched dispatch. Unmatched entries should have no effect on how long a matching record stays among the five displayed matches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retention happens before the match filter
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

<!-- done: 6 findings, files read: 18 -->
