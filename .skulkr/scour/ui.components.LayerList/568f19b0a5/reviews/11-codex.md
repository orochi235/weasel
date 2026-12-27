## Visibility solo can hide the container of a required layer
- where: packages/ui/src/components/LayerList/layerSolo.ts:42 (soloLayer)
- scenario: Put a mask row inside a group and give a sibling artwork row `dependsOn: ['mask']`. Alt-click Show Artwork with all rows initially visible. The mask stays checked, but solo unchecks its group, so the mask is effectively hidden and the artwork cannot show. The mask's group needs to stay visible too. A fixed group that's already hidden should block the solo.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.ts
- size: function
- cause: dependency lookup retains the row without its ancestor path
- confidence: sure

## Visibility solo can turn off a required layer's own visibility dependency
- where: packages/ui/src/components/LayerList/layerSolo.ts:38 (soloLayer)
- scenario: Give Artwork a visibility dependency on Mask and Mask a visibility dependency on Source. With all three visible, Alt-click Show Artwork. Solo keeps Artwork and Mask but turns off Source, so Mask stops showing and Artwork loses the visibility it was supposed to gain.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.ts
- size: function
- cause: dependency traversal stops after one hop
- confidence: sure

## The unlocked icon stays invisible when reached by keyboard
- where: packages/ui/src/components/LayerList/LayerList.module.css:108 (.lockToggle:focus-visible)
- scenario: On a desktop with the pointer away from the list, enter an unlocked row's controls with Right and focus its lock button. The focus selector loses to the more specific `.lockToggle[aria-pressed='false']` selector. The entire focused button, including its outline, stays at zero opacity. The lock should become visible on keyboard focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.module.css
- size: line
- cause: the opacity rule for an unlocked button outranks the focus rule
- confidence: sure

## Right-clicking a rename field can open the layer menu instead of the text-editing menu
- where: packages/ui/src/components/LayerList/RowParts.tsx:78 (RenameField)
- scenario: Rename a WeaselDraw layer and right-click selected text in the input to paste. The pointer-down stays in the input, but the context-menu event bubbles to Tree's row handler. WeaselDraw opens its layer menu and prevents the browser's editing menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: line
- cause: the field does not stop propagation of context-menu events
- confidence: sure

## Reparenting a layer during rename discards the draft and reopens the field
- where: packages/ui/src/components/LayerList/LayerList.tsx:67 (HeldLayerList)
- scenario: Start editing a layer name, type a draft, then undo a prior reparent using the host's undo control or otherwise have the host reparent the layer while the input is still focused. If the row moves to another expanded parent and stays renamable, its ID passes the rename guard. Tree unmounts the old row and mounts it under the new parent. The new input initializes from the saved label and takes focus, losing the draft without closing the edit or reporting the name.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/RowParts.tsx
- size: design
- cause: rename identity survives reparenting while draft state lives in the remounted field
- confidence: sure

## Alt-clicking a lock can emit an empty change notification
- where: packages/ui/src/components/LayerList/RowParts.tsx:98 (LockToggle)
- scenario: Alt-click the only editable layer's lock when it is already locked. Solo switches all editable layers back on, leaving the only layer unchanged, but the lock callback still receives an empty object. An analogous visibility solo suppresses its callback when nothing changes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: line
- cause: lock reports the solo result without checking whether it contains changes
- confidence: sure

## Files read

packages/ui/src/components/LayerList/LayerList.module.css
packages/ui/src/components/LayerList/LayerList.stories.module.css
packages/ui/src/components/LayerList/LayerList.stories.tsx
packages/ui/src/components/LayerList/LayerList.tsx
packages/ui/src/components/LayerList/RowParts.tsx
packages/ui/src/components/LayerList/index.ts
packages/ui/src/components/LayerList/layerList.fixture.tsx
packages/ui/src/components/LayerList/layerListProps.ts
packages/ui/src/components/LayerList/layerNodes.tsx
packages/ui/src/components/LayerList/layerSolo.ts
packages/ui/src/components/LayerList/layerTree.ts
<!-- done: 6 findings, files read: 11 -->
