## Renaming the sample key silently does nothing
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)
- scenario: Change the sample's Key in Attributes to mySample and commit. AttributesPane validates the new key and calls onRename, but the bench discards it. The draft can show a key that the schema never adopted. The fixed sample key should be displayed without a rename affordance.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: editable key wired to a no-op
- confidence: sure

## The drag ghost shows the default after the shared value changes
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES)
- scenario: Pick Gap in HostKind and edit its value from 8 to 20 in the preferences form. Both the resting and carried ghosts still show 8 because NodeGhost receives only the leaf and uses empty values. The ghost should reflect 20 like the other value-bearing previews.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: function
- cause: shared value omitted from ghost rendering
- confidence: sure

## The rating example exposes several checked radios at once
- where: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:30 (rating)
- scenario: Open HostKind with its default rating of 3. The first three options all expose aria-checked=true in one radiogroup. Only the option for rating 3 should be checked, while the first three stars can still be painted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: star-fill predicate reused for radio selection
- confidence: sure

## Changing kind in Attributes carries the preceding kind's live value
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:76 (editLeaf)
- scenario: Edit a number to 20, then use the Attributes pane's Kind picker to change it to boolean. The new leaf is committed with the old value 20, so all surfaces receive a number for a boolean. Switching through the left picker instead clears the old override and uses the new leaf's default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: kind changes through Attributes preserve the value override
- confidence: sure

## The Attributes picker offers alias as a standalone sample
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:67 (KindEditor)
- scenario: Select alias in the Attributes pane's Kind picker. The bench replaces its sample with an alias that has no target in its one-leaf schema, and the Kinds list has no selected row. The left picker intentionally omits alias because it requires another leaf to draw.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Attributes and Kinds derive eligible choices separately
- confidence: sure

## The Mixed hold cannot produce mixed node properties for the rating example
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:44 (PanelSurface)
- scenario: In HostKind, enable Mixed for the rating sample. The inspector selects two nodes but gives both rating 3 because differingValue has no rating case. The form marks the sample mixed while the inspector still reads an agreed rating. Host kinds need a way to supply another valid value for the inspector preview.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx, packages/prefs-editor/src/KindEditor/Surfaces.tsx, packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx
- size: design
- cause: alternate values are only available for a subset of built-in kinds
- confidence: sure

## Disabled leaves the drag ghost's carry interaction live
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:23 (GhostSurface)
- scenario: Enable Disabled and drag the resting ghost. The form inside it respects the hold, while the outer div still starts the drag and moves the floating ghost. Disabled should also block a new carry and stop an active one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag registration does not read the disabled scope
- confidence: sure

## The host rating renderer produces an empty menu
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:82 (KIT_SURFACES)
- scenario: Open the Menu preview on HostKind with rating selected. The preview provides no menu row renderer for the custom kind, so the menu resolver returns no rows and the button cannot demonstrate the rating. KindEditor advertises host renderers on every surface and currently has no menu-specific renderer contract.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: design
- cause: React leaf renderers have no adapter to menu rows
- confidence: sure

## The editor's pane minimums push the previews outside narrow hosts
- where: packages/prefs-editor/src/KindEditor/KindEditor.module.css:5 (.editor)
- scenario: Mount KindEditor inside a 600px-wide tool panel. The three content tracks alone require 680px, before the two handles and four gaps. The right-hand previews extend past the editor, and the overflow rule on the preview pane only scrolls within its own track. A host that clips its content leaves part of the previews unreachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rigid grid minimums without an editor-level overflow or compact layout
- confidence: sure

## The resting ghost exposes controls that accept input and discard it
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:34 (GhostSurface)
- scenario: Tab into the resting Gap ghost and operate its number control. NodeGhost renders an enabled PrefsForm with a no-op change callback, so the input looks editable but cannot change the sample. The resting representation should expose its carry interaction without adding fake editable controls to the tab order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: interactive ghost contents mounted without inert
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

<!-- done: 10 findings, files read: 10 -->
