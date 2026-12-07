## MenuButton discards callback ref cleanup
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:85 (MenuButton)
- scenario: A React callback ref installs a ResizeObserver on the trigger and returns a cleanup that disconnects it. On unmount the wrapper has discarded that cleanup via assignRef, so React calls the wrapper with null and the observer remains connected.
- evidence: read
- severity: low
- fix: packages/react/src/assignRef.ts if handled in the shared helper
- size: function
- cause: callback ref return value discarded
- confidence: sure

## Removing a mesh patch during a corner drag leaves a handle that can throw
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:64 (MeshHandles)
- scenario: Drag a corner on the second patch far enough to preview, then undo an earlier patch addition or otherwise supply a mesh with only the first patch while the overlay stays mounted. The frozen corner remains interactive at its fallback position. The next drag event passes its missing patch to moveMeshHandle, whose corner path accesses that patch's points. The stale gesture should end safely.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx if cancellation is handled in the shared edit session
- size: function
- cause: frozen positional refs survive topology replacement
- confidence: sure

## Ending one touch unfreezes mesh handle groups while another touch still drags
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)
- scenario: On a two-patch mesh, use one finger to drag a corner from the second patch onto a corner of the first, then release a second finger that was holding a different handle. The first finger's drag is still active in the shared edit session, but the release clears the frozen groups. The second patch's corner now merges under the first patch's key and its active DragPoint disappears. Group membership should stay fixed for the remaining gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx if the shared session exposes the group lifetime
- size: function
- cause: frozen groups cleared at individual pointer end
- confidence: sure

## MenuButton removes the trigger from the tab order when it is disabled for a reason
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:120 (MenuButton)
- scenario: Render a menu button with disabled and disabledReason="No document open". The trigger is natively disabled, so a keyboard user cannot focus it to learn the reason. The kit requires controls held for a reason to stay focusable while refusing activation.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: disabled state used as the native disabled attribute without checking the reason
- confidence: sure

## An open MenuButton still runs actions after it becomes disabled
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:133 (MenuButton)
- scenario: Open a menu with a delete item, then have the enclosing scope disable the control as the document becomes locked. The open portal remains interactive and choosing Delete still invokes the callback. Disabling the control should prevent further actions from that menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx if the trigger hook handles the disabled transition
- size: function
- cause: disabled state only applies to the trigger element
- confidence: sure

## MeshEditor leaves the patch swatch at the committed color during a commit-only drag
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:72 (MeshEditor)
- scenario: Supply onChange alone and drag a corner's opacity. The corner readout follows its local draft, but the patch swatch still shows the original alpha until release. The edit protocol requires the control to draw its draft for commit-only callers.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: corner previews are only forwarded to the optional external callback
- confidence: sure

## OpacityRange loses the exact starting alpha when a caller normalizes previews
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)
- scenario: Start at 127/255 and write each onInput preview back through an 8-bit alpha field. A drag to 80% writes back 204/255, which equals 0.8, but a drag to 70% writes back 179/255, which differs from 0.7. After that render, Escape asks to restore 50% and alphaAt takes the normalized preview as a new start, emitting 0.5 instead of 127/255.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts if edit start is captured by the shared range hook
- size: design
- cause: gesture start inferred from controlled prop echoes
- confidence: sure

## A disabled opacity slider retains a visible thumb outline in beveled themes
- where: packages/ui/src/components/OpacityRange/OpacityRange.module.css:27 (disabled thumb rules)
- scenario: Disable an opacity slider in the Win9x theme. The thumb background becomes transparent but InlineRange's inset bevel still draws its outline. The disabled treatment calls for the thumb to disappear.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: thumb background cleared while the thumb shadow remains
- confidence: sure

## PageTabs interprets distant presses on the same tab as a double press
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:60 (usePageTabs)
- scenario: Press opposite ends of a wide tab within the double-click time window. The second press opens rename and skips the regular onSelect notification, even with the presses much farther apart than the kit's double-click distance limit.
- evidence: read
- severity: low
- fix: packages/ui/src/useReorderDragList.ts if press coordinates are forwarded by the reorder hook
- size: function
- cause: double-click test compares only tab identity and elapsed time
- confidence: sure

## PageTabs reports a move for a page deleted during its drag
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:80 (usePageTabs)
- scenario: Start dragging page A, then remove A through undo or a document update while the list stays mounted. Release the drag. The saved dragged ids still include A, and movedIndex ignores its -1 source index, so onMove receives the missing id. The PageTabs story's consumer would splice undefined into its pages and fail on the next render.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing source page treated as a valid reorder
- confidence: sure

## Enter in the page rename field can submit an enclosing form
- where: packages/ui/src/components/PageTabs/RenameField.tsx:37 (RenameField)
- scenario: Render the page strip inside a form with a submit button, open a rename and press Enter. The field commits but never prevents Enter's implicit form submission, so the surrounding form can submit during the inline rename.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: rename completion stops propagation but leaves the key's default action
- confidence: sure

## Confirming an unchanged page name can rename it
- where: packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)
- scenario: Load a page with the name `  Draft  `, open the rename field and press Enter without typing. The handler compares the trimmed value to the untrimmed initial name, firing onRename with `Draft` even though the field was unchanged.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unchanged check compares normalized text with raw initial text
- confidence: sure

## Restoring a deleted page reopens its abandoned rename field
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:48 (usePageTabs)
- scenario: Open an inline rename, remove that page through a document update while the strip stays mounted, then restore the page with the same id through undo. Removing the tab unmounts its input without a blur event, and the strip keeps the editing id. Undo mounts a fresh rename field and steals focus even though the original edit ended when the page disappeared.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: editing id is cleared on hold but survives page removal
- confidence: sure

## Files read

packages/ui/src/components/MenuButton/MenuButton.tsx
packages/ui/src/components/MenuButton/index.ts
packages/ui/src/components/MeshEditor/MeshEditor.module.css
packages/ui/src/components/MeshEditor/MeshEditor.stories.tsx
packages/ui/src/components/MeshEditor/MeshEditor.tsx
packages/ui/src/components/MeshEditor/MeshHandles.stories.module.css
packages/ui/src/components/MeshEditor/MeshHandles.stories.tsx
packages/ui/src/components/MeshEditor/MeshHandles.tsx
packages/ui/src/components/MeshEditor/index.ts
packages/ui/src/components/OpacityRange/OpacityRange.module.css
packages/ui/src/components/OpacityRange/OpacityRange.stories.tsx
packages/ui/src/components/OpacityRange/OpacityRange.tsx
packages/ui/src/components/OpacityRange/index.ts
packages/ui/src/components/PageTabs/PageTabs.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.tsx
packages/ui/src/components/PageTabs/PageTabs.tsx
packages/ui/src/components/PageTabs/PageTabsAlong.tsx
packages/ui/src/components/PageTabs/RenameField.tsx
packages/ui/src/components/PageTabs/index.ts
packages/ui/src/components/PageTabs/usePageTabs.tsx

<!-- done: 13 findings, files read: 21 -->
