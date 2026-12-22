## The rating renderer exposes multiple selected radios
- where: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:31 (rating)
- scenario: Open HostKind at its default rating of 3 → the radios for 1, 2, and 3 all expose aria-checked=true. Only 3 should be checked, even though three stars are visually filled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared predicate for checked state and star fill
- confidence: sure

## Menus drop the host's renderer map
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:78 (KIT_SURFACES menu draw)
- scenario: Open the HostKind story's rating menu → it renders without the rating renderer that KindEditor promises on every surface. The menu draw discards renderers and BarMenu has no prop for forwarding the map.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: design
- cause: renderer override omitted from menu API and invocation
- confidence: sure

## The drag ghost keeps showing the default after a value edit
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES ghost draw)
- scenario: In HostKind, click the fourth star on the preferences form, then inspect or carry the drag ghost → the ghost still renders the default three stars. Both copies use NodeGhost, which supplies an empty values map. The bench promises the same value on its surfaces.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: design
- cause: bench value never reaches the ghost's form
- confidence: sure

## The Attributes key field accepts a rename the bench discards
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)
- scenario: Change the sample's Key from sample to rating and commit the field → AttributesPane validates and retains the draft, but onRename is a no-op, so the schema is still stored under sample. The editor should present the fixed key as read-only or omit the field.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: design
- cause: editable key UI wired to a no-op
- confidence: sure

## Changing kind from Attributes carries the old kind's value into the new one
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:74 (editLeaf)
- scenario: Enter hello on a string surface, then use the Attributes Kind picker to choose boolean → the bench keeps hello as the explicit boolean sample value. Picking boolean in the Kinds list clears the override and starts at the boolean default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: attribute commits preserve the override across a kind change
- confidence: sure

## The inspector cannot show Mixed for the story's rating kind
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:47 (PanelSurface)
- scenario: Enable Mixed in HostKind → both scratch nodes get the same rating because differingValue returns undefined for rating. The inspector still displays a single concrete three-star value while the form receives a mixed path. The bench should obtain a second rating or indicate that the inspector cannot demonstrate Mixed for this kind.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindBench.ts, packages/prefs-editor/src/KindEditor/KindEditor.tsx
- size: design
- cause: equal values used as a fallback for unsupported mixed samples
- confidence: sure

## Editing only the second scratch node can silently clear the inspector's mixed state
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:49 (PanelSurface)
- scenario: Set a number to 10, enable Mixed, then enter 10 into the inspector's mixed number control → the panel writes 10 to both nodes. Only the second needs to change, so the listener sees the first still equal to the bench value and skips onValue. The synchronization effect has no changed dependency and the inspector stays uniform while Mixed is still on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene feedback compares only the first scratch node
- confidence: sure

## Disabled leaves can still be picked up in the ghost card
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:23 (GhostSurface)
- scenario: Enable Disabled, then drag from the ghost's label → the raw control drag still starts and displays a moving ghost. The hold scope reaches the form controls but the drag's begin callback never checks it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag registration ignores the disabled scope
- confidence: sure

## The editor's minimum grid width can push the surfaces outside its host
- where: packages/prefs-editor/src/KindEditor/KindEditor.module.css:5 (.editor)
- scenario: Mount the editor in a 600px-wide pane that clips overflow → the three tracks alone require 680px before handles and gaps, and the editor has no horizontal scroll or alternate layout. Its rightmost surfaces are clipped by the host even though the surfaces pane itself can scroll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed track minima with no narrow-host overflow handling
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

<!-- done: 9 findings, files read: 10 -->
