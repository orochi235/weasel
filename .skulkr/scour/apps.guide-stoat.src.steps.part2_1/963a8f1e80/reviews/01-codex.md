## Opening a paged Stoat save can crash the Boxes panel
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:36 (openFromFile)
- scenario: In Chapter 23, delete Lane to remove its chapter-specific layout, then save and open the resulting file in Chapter 13 or 14. The built-in page run and page nodes are on the Boxes layer and have undefined data. The generic decoder and scene loader accept them, then the Boxes list reads node.data.role and throws after the current scene has been replaced. Open should reject incompatible documents before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: application data compatibility is assumed from the scene envelope
- confidence: sure

## Locking one box disables Recolor for all the other boxes
- where: apps/guide-stoat/src/steps/14-drags/edits.ts:51 (canRecolor)
- scenario: Lock Start in the Paint order panel and choose Edit → Recolor. Chapter 13 exchanges the fills of Work and Done and leaves Start alone. Chapter 14 disables Recolor with “A box is locked” even though Work and Done are both editable. The drag chapter should retain the preceding chapter's unlocked-box behavior.
- evidence: read
- severity: low
- size: function
- cause: eligibility rejects any locked box instead of filtering the editable operands
- confidence: sure

## The dispatch log drops keys that the Arrange keymap consumes without a binding
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:89 (DispatchLog)
- scenario: Press A on the main canvas, then X or Escape. The modal Arrange keymap consumes X and stays open, or consumes Escape and closes. The dispatcher records these as handled with skipped set to keymap and no matched bindings. The log drops both records, hiding the reason those keys had no ordinary action. It should show inputs settled by the keymap and identify how they were handled.
- evidence: read
- severity: low
- size: function
- cause: nonempty binding matches are required even for handled keymap records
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
