## Changing a numeric bound can leave the sample outside the new range
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:81 (editLeaf)
- scenario: Set an explicit number sample to 8, then lower its maximum to 5. The attribute edit preserves 8 and hands it to the surfaces even though the new schema only allows values up to 5.
- evidence: read
- severity: medium
- size: function
- cause: value compatibility checked by kind identity alone
- confidence: sure

## Bench undo intercepts native text undo in editable controls
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:85 (onKey)
- scenario: Type an uncommitted edit into a text field and press Mod+Z. The editor captures the event and prevents native undo before the field can handle it, stepping the bench history or doing nothing if it is empty. The schema editor's own handler checks for a field draft first.
- evidence: read
- severity: medium
- size: function
- cause: capture handler ignores field undo ownership
- confidence: sure

## The menu drops the renderer supplied for a custom kind
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:78 (menu draw)
- scenario: Open the Menu surface in the HostKind story with rating selected. Its stars renderer is never supplied to the menu, despite KindEditor advertising host renderers on every surface.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: design
- cause: menu renderer contract differs from the other surfaces
- confidence: sure

## Editing a nested menu field replaces the entire sample with that field
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:82 (menu draw)
- scenario: Select an object sample with a numeric field and edit that field in the menu. The menu sends the field's dotted path and a number, but the adapter discards the path and stores the number in place of the object. The other fields and the object's shape should survive the edit. The read adapter likewise supplies no live value at the descendant path.
- evidence: read
- severity: medium
- size: function
- cause: path-aware menu connected to whole-value callbacks
- confidence: sure

## Disabling the drag ghost leaves its current drag alive
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:33 (GhostSurface)
- scenario: While carrying the ghost, toggle Disabled with the keyboard and then toggle it off before releasing the pointer. The ghost disappears and reappears on the same drag, which kept tracking the pointer and holding the handle in its dragging state. Disabling should end that drag and release the handle.
- evidence: read
- severity: low
- size: line
- cause: disabled state checked only at drag start
- confidence: sure

## Inspector drafts enter the bench's committed undo history
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:50 (PanelSurface)
- scenario: Drag a numeric control in Node properties long enough to exceed the history coalescing window, then cancel the drag. SelectionPanel writes drafts into the scene and restores them on cancel. The bench subscribes to those data changes without distinguishing drafts from commits, so undo can revisit the canceled values.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx, packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts
- size: design
- cause: scene notifications treated as committed edits
- confidence: sure

## Files read

packages/prefs-editor/src/KindEditor/GhostSurface.tsx
packages/prefs-editor/src/KindEditor/KindEditor.module.css
packages/prefs-editor/src/KindEditor/KindEditor.stories.module.css
packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx
packages/prefs-editor/src/KindEditor/KindEditor.tsx
packages/prefs-editor/src/KindEditor/KindList.tsx
packages/prefs-editor/src/KindEditor/PanelSurface.tsx
packages/prefs-editor/src/KindEditor/Surfaces.tsx
packages/prefs-editor/src/KindEditor/useBench.ts
packages/prefs-editor/src/KindEditor/useKindsAnnex.tsx

<!-- done: 6 findings, files read: 10 -->
