## Editing nested data throws when the node has no data object yet
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)
- scenario: A pose-only node with optional data has a classified kind whose schema exposes a nested metadata path such as `data.style.opacity`. The panel reads the path as unset, but entering a value throws when the path writer calls `Object.hasOwn(undefined, 'style')`. The edit should create the missing containers and save the value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/model.ts
- size: line
- cause: recursive path writer assumes a non-null root
- confidence: sure

## An unrelated edit prevents a canceled live edit from being restored
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites)
- scenario: Live-edit a node's position, then let an external update change its label before canceling. The label update changes the data identity, so the restore guard skips the entire node and leaves the draft position in the scene. Cancel should restore the position and preserve the new label. Committing instead also loses the pre-drag position as the undo baseline.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rollback checks whole-node field identities instead of the changes made by the draft
- confidence: sure

## A slider gesture can commit to a different node after selection changes
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:165 (SelectionPanel)
- scenario: Drag a slider for node A and let a keyboard shortcut or a synchronized selection change select same-kind node B before releasing the pointer. The row stays mounted, its live handler reads B's selection, and the release commits A's slider value to B. The edit should stay with A or be canceled when the selection changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/renderLeaf.tsx
- size: function
- cause: live gesture reused across targets and writes resolve the current selection on every callback
- confidence: sure

## Returning an unset slider to its starting position silently saves a value
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:161 (leafWrites)
- scenario: An unset optional slider field displays the minimum as its starting thumb position. Drag it higher, return to the starting position, and release. The range skips commit when the thumb returns to its starting position, leaving the minimum stored by a draft with no undo step. An unchanged gesture should leave the field unset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: a no-net-movement release has no terminal callback to clear scene drafts
- confidence: sure

## Rows marked through a secondary paired field behave as unmarked on press
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:151 (SelectionPanel)
- scenario: In SelectedRows, Position is marked by `pose.y` and Appearance is marked too. Press Position to begin a drag. The row emits `pose.x`, which the event hook checks against the raw marked paths, so it immediately replaces the selection instead of waiting for a click. Cmd/Ctrl-click also adds `pose.x` in the story and leaves Position marked through `pose.y`, so the documented toggle cannot take it out.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx
- size: function
- cause: row rendering, gesture handling, and the story compare different representations of the same marked row
- confidence: sure

## An earlier mark can override the last mark's scroll and tab target
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:150 (SelectionPanel)
- scenario: Mark `pose.x`, then a section on another tab, then `pose.y` when X and Y share a row. Normalization produces Position, the section, Position, and deduplication keeps the first Position. The panel takes the section as the lead, although the last mark should open and scroll to Position.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PanelCells/selection.tsx
- size: line
- cause: deduplication preserves the first occurrence before lead selection
- confidence: sure

## The dev warning caches retain every distinct schema error for the session
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:68 (warnPartial), packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:81 (warnUnwritable)
- scenario: In a dev host that opens successive documents with generated schemas, render a new malformed field or attempt to edit a missing declared field at a new path on each document. The module-level sets retain all those paths and kind names after each scene and panel have been discarded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning deduplication
- confidence: sure

## A supported external selection can expose controls that throw on locked nodes
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:137 (SelectionPanel)
- scenario: Pass a local selection handle or an object with `current` holding a node in a locked layer. The panel renders an enabled Position control because it checks only node existence. Editing it calls the scene's guarded setter and throws. The locked node should be excluded from edits or displayed read-only.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
- size: function
- cause: the panel accepts external selections but assumes scene selection filtering
- confidence: sure

## The character schema's documented field coverage omits valid range styles
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)
- scenario: Build a range editor using the schema's documented one-control-per-field coverage. A range carrying its own outline, glyph rotation, or language has no corresponding control, although `RangeStyle` reads `stroke`, `rotate`, and `lang` and `RunStylePatch` writes each. The public description should identify the subset the schema actually exposes if those fields are intentionally outside the strip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the schema description overstates its field coverage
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

<!-- done: 9 findings, files read: 17 -->
