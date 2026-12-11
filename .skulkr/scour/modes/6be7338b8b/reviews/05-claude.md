# Findings: modes

## CROP allows `edits-page`, the tag every content-editing action and tool carries, so deleting, pasting, grouping, slicing and rigging stay live inside the crop transaction
- where: packages/modes/src/presets/default.ts:89 (CROP)
- scenario: In the default preset, a user enters Crop (`C`), then presses Delete, pastes, groups (Cmd+G), reorders, or switches to slice, shape builder, girth, bone or weight. All of these gate on `{ capability: 'edits-page' }` (packages/editing/src/actions/delete/delete.ts:137, clipboard/action.ts:51, edit/group.ts:76, reorder/reorder.ts:136, path-tools slice/slice.ts:26, rig bone/useBoneTool.ts:80, and others), and CROP's `allows: ['edits-page']` admits every one of them. So content edits run inside a strict mode described as "Change the page extents as one undoable step": they fold into the crop's single undo step, and Cancel (Escape) discards them along with the crop. The mode should admit only page-extent editing, the way FREE_TRANSFORM admits only `transforms-selection`. Across the codebase `edits-page` means "edits the document's content", and NORMAL lists it for exactly that reason. CROP needs a tag of its own (for example `edits-extents`) in `SHIPPED_TAGS`, carried by the crop tool or action.
- evidence: read (grep of `'edits-page'` across packages; the crop tool's own tags not traced)
- severity: medium
- fix: packages/modes/src/presets/default.ts, packages/modes/src/capabilities.ts, the crop tool or action that should carry the new tag
- size: function
- cause: one tag doing two jobs, document content and page extents
- confidence: likely

## Files read
packages/modes/src/capabilities.ts
packages/modes/src/decorations.ts
packages/modes/src/eligibility.ts
packages/modes/src/index.ts
packages/modes/src/modeDefinition.ts
packages/modes/src/pbt.fixture.ts
packages/modes/src/presets/default.ts
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts

<!-- done: 1 findings, files read: 9 -->
