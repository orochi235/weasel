## Editing a nested property throws when the node's data root is null
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)
- scenario: A scene uses null for a node's initial payload and exposes a numeric leaf at data.style.size. The panel reads the leaf as unset. Typing a size calls setAtPath with the null root and two remaining segments, so Object.hasOwn(null, 'style') throws instead of creating the missing record. A direct child such as data.size can already materialize the root.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing root normalization before nested writes
- confidence: sure

## An unrelated scene edit makes a live preview permanent on cancellation
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites)
- scenario: Drag a slider for data.opacity from 0.5 to 0.7, then let another editor move the node before canceling the draft. A cancel without another preview skips restoration because pose changed. A cancel that first previews the starting value rebases the saved snapshot at 0.7 because pose changed, then restores 0.7. Either way the canceled opacity remains without an undo step. Opacity should return to 0.5 and the new pose should survive.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draft ownership checked against whole-node state
- confidence: sure

## A slider returned to its starting position can save a value without an undo step
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:161 (leafWrites)
- scenario: Expose an optional number as a live slider with minimum 0 and no absentIsDefault flag. A node with no value starts with its thumb at 0. Drag away and back to 0 and release. The range sends a final numeric preview of 0 and suppresses both commit and cancel because the thumb ended where it started. The node now explicitly holds 0 and the readout stops showing it as unset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: no terminal restoration for a no-change gesture
- confidence: sure

## Changing the selection mid-drag applies the old slider gesture to the new node
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:160 (SelectionPanel)
- scenario: Preview a live slider edit on node A, then have the host switch selection to node B with the same schema before pointer release. The slider stays mounted and its latest callbacks now use B's selection. Releasing commits the value picked for A to B, while restoring A's draft. The original edit should stay with A or be canceled.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live write target changes during an open gesture
- confidence: sure

## The panel offers editable controls for locked nodes in a host-supplied selection
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:136 (SelectionPanel)
- scenario: A host passes the current ID from its own layer-list selection, pointing to a node in a locked layer. The panel accepts a current-only selection and enables the node's Position fields just as it does for an unlocked node. Confirming a Position edit throws from the scene lock guard. The panel should refuse the edit before calling the scene setter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene locks omitted from control availability
- confidence: sure

## Declared-field edits bypass the kind's settle callback
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:47 (writeLeaf)
- scenario: A custom container's property entry uses settle to normalize its pose and data on property writes. Editing a data leaf invokes that callback, but editing units.drawnAt or replacing clip through the same schema skips it because the declared-field branch continues before settleOf. The property-write contract promises the callback for the entry's writes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: declared-field branch exits before settling
- confidence: sure

## No-change slider gestures retain snapshots for nodes the panel no longer edits
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:165 (leafWrites)
- scenario: In a long-lived inspector, select successive nodes with the same numeric slider, drag each slider away and back, and release without committing another edit at that path. The control sends previews and no terminal callback. The next selection's preview adds another ID to the same map. Even deleted nodes' original and preview pose and data references remain reachable until a commit, cancel or reset at that path or panel disposal.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: unfinished drafts retained across selections
- confidence: sure

## The Sections story loses edits whenever its render function runs again
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:187 (Sections)
- scenario: Change Width in the Sections story, then rerender the mounted story from its host. The render function creates a new scene and the panel shows the original width of 220. The editable example should keep its scene for the lifetime of the story instance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scene re-created during story render
- confidence: sure

## The character schema's coverage documentation omits three supported range fields
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)
- scenario: A host follows the schema documentation and uses it to build controls for every StyledRun field supported in a range. A selected range can carry stroke, rotate and lang, and RangeStyle and RunStylePatch accept all three, but the schema offers no control for them. Document the actual subset or provide those controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: exhaustive-coverage claim over a partial schema
- confidence: sure

## The kit icon bundle omits glyphs from several kit packages
- where: packages/ui-canvas/src/kitIcons.ts:9 (kitIcons)
- scenario: Follow the ui-canvas README and register kitIcons as the kit-wide table in a workshop that also shows a path-tools Fillet control. The registry cannot resolve path-tools:fillet because the bundle never registers the path-tools table. The same omission affects the diagram, rig and kernel3d tables. The documented bundle should resolve those names or document which tables the host must add.
- evidence: read
- severity: low
- fix: packages/ui-canvas/README.md
- size: line
- cause: registry coverage overstated
- confidence: sure

## Files read

packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts
packages/ui-canvas/src/components/inspector/CharacterOptions/index.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.module.css
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.module.css
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/declaredFields.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/index.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/nodeModel.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/scopes.ts
packages/ui-canvas/src/icons.gen.ts
packages/ui-canvas/src/index.ts
packages/ui-canvas/src/kitIcons.ts
packages/ui-canvas/src/pbt.fixture.ts
packages/ui-canvas/src/testing/rectScene.ts
packages/ui-canvas/src/testing/withIcons.tsx

<!-- done: 10 findings, files read: 17 -->
