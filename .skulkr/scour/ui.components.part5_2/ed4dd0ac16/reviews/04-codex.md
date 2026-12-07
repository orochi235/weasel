## An open MenuButton still runs actions after the button becomes disabled
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:133 (MenuButton)
- scenario: Open the menu, then disable the control through its prop or a surrounding scope while focus is on an item → the trigger becomes disabled but the portal remains open and the focused item still runs on Enter. Disabling the control should also make its open menu inoperable.
- evidence: read
- severity: medium
- size: function
- cause: disabled state only reaches the trigger
- confidence: sure

## MenuButton drops the cleanup returned by a callback ref
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:85 (MenuButton)
- scenario: Pass a React 19 callback ref that observes the trigger and returns an unsubscribe function → unmounting or replacing the ref calls it with null but never runs its returned cleanup. The observer can remain subscribed after the trigger goes away.
- evidence: read
- severity: low
- size: function
- cause: assignRef discards callback cleanup
- confidence: sure

## Ending either of two mesh drags can regroup handles while the other is still pressed
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)
- scenario: Drag a point on a later patch onto a same-kind point on an earlier patch, then tap a different handle with another finger while keeping the first finger pressed → the second finger's release clears the frozen grouping, so the grabbed point merges into the earlier point and its handle unmounts. The first drag should retain its handle until the shared edit ends.
- evidence: read
- severity: medium
- size: function
- cause: grouping lifetime tied to individual pointer endings
- confidence: sure

## Removing a mesh patch during a corner drag can throw
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:69 (MeshHandles)
- scenario: While previewing a corner drag on the last patch, replace the controlled mesh with one that lacks that patch, such as by undoing a patch insertion → the frozen corner remains rendered, and the next move passes its stale patch reference to moveMeshHandle, whose carriedBy call reads the missing patch. The obsolete drag should end safely.
- evidence: read
- severity: medium
- size: function
- cause: frozen references survive a topology replacement
- confidence: sure

## Escape restores a rounded opacity when the parent quantizes drag previews
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)
- scenario: Start at 103/255 and preview 61% into a parent that stores alpha as an 8-bit channel. The parent passes back 156/255, which matches neither the original alpha nor the exact 0.61 sent by onInput. Escape supplies the starting percent (40), but alphaAt replaces the snapshot and emits 0.40, which stores as 102/255. It should restore 103/255.
- evidence: read
- severity: medium
- size: design
- cause: edit start inferred from controlled prop equality
- confidence: sure

## Returning an opacity slider to its starting position leaves preview transactions open
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:38 (OpacityRange)
- scenario: Start at 40%, drag to 60%, return to 40%, and release. onInput opened a preview transaction, but InlineRange emits neither a commit nor a cancel when the final percent equals the starting percent. The caller should receive an end signal for the abandoned preview without an undo step.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: unchanged release suppresses both terminal callbacks
- confidence: sure

## The disabled opacity slider can still show a raised thumb
- where: packages/ui/src/components/OpacityRange/OpacityRange.module.css:27 (disabled thumb rules)
- scenario: Disable the range in a theme that sets the raised bevel token → the thumb's background becomes transparent, but InlineRange's thumb shadow still draws its raised outline. The disabled slider's skin is supposed to remove the thumb affordance.
- evidence: read
- severity: low
- size: line
- cause: thumb shadow survives disabled styling
- confidence: sure

## The navigation-only PageTabs story stays on its initial page
- where: packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)
- scenario: Pick Page 1 or Page 3 in the navigation-only story → its no-op onSelect leaves Page 2 selected because current is always "b". The story should demonstrate changing the current page without enabling edit controls.
- evidence: read
- severity: low
- size: function
- cause: fixed controlled selection with no update
- confidence: sure

## Dragging a page that was deleted can report a move for the deleted ID
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:78 (usePageTabs)
- scenario: Start reordering a page, remove it through an external document update after crossing the threshold, then release. The container drag survives the row removal. The drop is reported with the old ID and an index computed from a missing source. A consumer such as the editable story can splice an undefined page into its list, then crash while rendering it. A drop of a deleted page should be ignored.
- evidence: read
- severity: medium
- size: line
- cause: missing source index is passed through to onMove
- confidence: sure

## PageTabs double-press renames even when the two presses are far apart
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:60 (usePageTabs)
- scenario: Set a small gestures.doubleClickPx and quickly click opposite ends of a wide tab → both presses name the same ID, so the second opens the rename field even though their positions exceed the double-click tolerance. They should remain independent selections.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx, packages/ui/src/useReorderDragList.ts
- size: function
- cause: double-press detection uses only page ID and time
- confidence: sure

## A deleted page can reopen its old rename session when restored
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:47 (usePageTabs)
- scenario: Start renaming a page, delete it with an external document command, then undo the deletion. The field unmounts, but editing keeps that page ID and mounts a new focused rename field as soon as the ID returns. Removing the page should end its rename session.
- evidence: read
- severity: low
- size: line
- cause: editing ID survives removal from pages
- confidence: sure

## Curved PageTabs reorder jumps across the seam of a closed track
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)
- scenario: Drag a page near the end of a circle past the closure by a few pixels → the pointer measurement wraps back to the start and the drop gap jumps to the first tab. The pointer should stay unwrapped around its previous position, as it does when scrolling the same run.
- evidence: read
- severity: medium
- size: function
- cause: closed-track projection has no previous position
- confidence: sure

## An untouched page name with surrounding whitespace is treated as a rename
- where: packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)
- scenario: Open rename on a loaded page named " Draft " and press Enter without editing → the trimmed "Draft" compares unequal to raw initial and calls onRename. Leaving the field untouched should leave the stored name and undo history alone.
- evidence: read
- severity: low
- size: line
- cause: comparison mixes trimmed input and raw initial text
- confidence: sure

## Alt+arrow reorders in the wrong direction on a reversed curved track
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:158 (createKeyCapture)
- scenario: In an LTR document, lay pages along an arc that runs from screen right to screen left. Alt+Left on a middle tab decrements its page index, moving it toward screen right. The chord should move the tab toward the arrow, as it does on the straight strip.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx, packages/ui/src/components/PageTabs/PageTabsAlong.tsx
- size: function
- cause: keyboard direction uses CSS direction instead of run direction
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

<!-- done: 14 findings, files read: 21 -->
