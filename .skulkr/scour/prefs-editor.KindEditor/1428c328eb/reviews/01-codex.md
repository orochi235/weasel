## Rating story exposes several checked radios for one rating
- where: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:30 (rating)
- scenario: Open HostKind with its default rating of 3. The radios labeled 1, 2, and 3 all expose checked state in one radiogroup. Only 3 should be checked, even though all three stars should look filled.
- evidence: read
- severity: low
- size: line
- cause: filled state reused as selection state
- confidence: sure

## Changing the bench value leaves the drag ghost showing the default
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES ghost)
- scenario: Edit the number in the preferences form, then look at or drag the ghost. Both ghost copies use NodeGhost with an empty values object, so the sample continues to show the schema default instead of the shared bench value.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: function
- cause: bench value omitted at the ghost boundary
- confidence: sure

## Changing kind in Attributes carries over the previous kind's value
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:76 (editLeaf)
- scenario: Set a number sample to 7, then choose Boolean in Attributes → Kind. The new leaf is committed with the old numeric value and every surface receives 7 as the Boolean sample. Picking Boolean from the kinds list clears the override and uses the new default.
- evidence: read
- severity: medium
- size: line
- cause: only list selection clears the value on kind change
- confidence: sure

## The Attributes Key field accepts a rename the bench discards
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)
- scenario: Enter a valid new key such as rating in the Attributes Key field and commit it. AttributesPane validates and calls onRename, which does nothing. The Path still says sample and the bench has no undo step for the apparent edit. A fixed sample key should be presented as fixed.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: editable key paired with a no-op rename callback
- confidence: sure

## The node-properties card stays uniform for mixed list samples
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:47 (PanelSurface)
- scenario: Choose List and turn on Mixed. The form is explicitly marked mixed, while the panel selects two nodes that both hold the same list because differingValue returns undefined for lists. The panel cannot show the mixed state the toggle requests.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindBench.ts
- size: function
- cause: no differing sample value for lists
- confidence: sure

## The drag ghost still follows the pointer while Disabled is on
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:23 (GhostSurface)
- scenario: Enable Disabled and drag the ghost from its handle. The nested field is held, but the outer handle still starts Carry and moves the floating copy. The Disabled hold is documented to hold every surface disabled.
- evidence: read
- severity: medium
- size: function
- cause: raw drag action ignores control access
- confidence: sure

## Open popover fields fall outside the bench's history shortcut check
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:81 (onKey)
- scenario: Edit a sample through its popover, leave focus in the popup field, then press Mod+Z. The event bubbles through the React tree, but the popup is portaled outside the editor's DOM subtree. The containment check declines to undo the bench edit even though the focused field belongs to the bench.
- evidence: read
- severity: medium
- size: function
- cause: DOM ancestry used to determine ownership of portaled controls
- confidence: sure

## A narrow host clips access to the surfaces pane
- where: packages/prefs-editor/src/KindEditor/KindEditor.module.css:6 (.editor)
- scenario: Mount KindEditor in a 600 px wide inspector whose host clips overflow. The three content tracks alone require at least 680 px before gaps and handles, so the right edge of the surfaces pane lies outside the viewport. Its own scrolling operates within its overflowing grid track and cannot bring that track into view.
- evidence: read
- severity: medium
- size: function
- cause: fixed grid minima with no narrow layout or editor-level scrolling
- confidence: sure

## Host surface IDs can collide with built-in card IDs
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:98 (Surfaces)
- scenario: Supply a custom form card with id form, then remove or replace it as the host changes configuration. Both it and the built-in form use the same sibling key, so React can warn and reconcile the wrong card. The public surface contract does not reserve the built-in IDs.
- evidence: read
- severity: low
- size: line
- cause: built-in and host cards share one key namespace
- confidence: likely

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

<!-- done: 9 findings, files read: 10 -->
