## Typing a map key through an existing key can erase the existing entry
- where: packages/ui/src/components/Prefs/mapRows.ts:38 (mapRecordOf)
- scenario: With entries named `a` and `b`, rename the later row `b` to `apple` by typing. When the text first becomes `a`, the editor emits a record containing only the renamed row's value. Once the key becomes `apple`, the old `a` row is only present in local state. Unmounting, saving, or another owner update at the collision loses the stored entry. A colliding draft should leave the existing entry intact.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx
- size: design
- cause: draft key collisions are written as destructive record replacements
- confidence: sure

## An outer form cancels an inner form's running drop animations
- where: packages/ui/src/components/Prefs/dropMotion.ts:17 (slidesOf)
- scenario: A custom row renderer embeds another preferences form. Start a drop slide in the inner form, then change the outer form's width or height while that slide runs. The outer effect cancels every reflow animation in its subtree, including the inner form's slide. The inner form should own the lifetime of its slides.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: function
- cause: animation collection crosses nested form boundaries
- confidence: sure

## Empty tabs discard content supplied for their lead
- where: packages/ui/src/components/Prefs/objectRows.tsx:100 (drawnChildren)
- scenario: A surface supplies a lead note for an object tab whose fields are all hidden by conditions. The tab disappears along with the note even though the assembled tab content includes the note. A tab with content should remain available.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/objectRows.tsx
- size: line
- cause: emptiness test ignores the assembled content
- confidence: likely

## Hit testing subtracts too little slide displacement in a scaled form
- where: packages/ui/src/components/Prefs/dropTarget.ts:92 (measure)
- scenario: Put a draggable form inside an ancestor with `scale(2)`. When a subsequent drag measures a row still sliding from the previous drag, a remaining 10 CSS pixel translation moves the bounding rect 20 client pixels. The measured position keeps 10 pixels of the slide, shifting the before/after boundary for the new drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: function
- cause: local transform offsets subtracted from client coordinates
- confidence: sure

## Disabling drop motion leaves in-flight slides running
- where: packages/ui/src/components/Prefs/dropMotion.ts:57 (useDropMotion)
- scenario: Remove the form's optional `drop` prop while a row is sliding. The hook forgets the previous layout and returns before cancelling its animations, so rows keep moving with drop motion disabled until the old duration expires.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: line
- cause: motion-off path skips animation cancellation
- confidence: sure

## A map entry disabled by its own condition can still be renamed or removed
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:134 (renderLeaf)
- scenario: Give the map item an item-dependent `enableIf` that disables one entry while leaving the others editable. The value control is disabled through `entryContext`, but the key field and remove button still edit that entry because the editor receives only a whole-map disabled flag. The list path can disable individual entries.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx
- size: function
- cause: entry conditions only reach the map value renderer
- confidence: sure

## Mixed unions compare raw tags while the picker shows fallback tags
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:143 (renderLeaf)
- scenario: Select two objects with a camera union, one holding a stale variant tag from a saved document and the other holding a valid perspective value. The union default also has the perspective tag. The stale value alone reads as perspective, but the pair has no chosen variant and cannot edit the shared perspective fields. The same fallback should apply before comparing variants and editing their fields.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: function
- cause: mixed rendering bypasses normalization to the union default
- confidence: sure

## Nested object tab keys can be derived from a different union variant
- where: packages/ui/src/components/Prefs/tabRun.ts:42 (leafInside)
- scenario: Two union variants both have an object field with tabs under the same key. The first variant lacks the leading tab of the second variant's tab run. Open a later tab in the second variant, then hide an earlier tab in that run through a condition. The lookup reads the first variant's children, so the strip can change React key and reset the open tab.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/tabRun.ts
- size: function
- cause: first matching variant wins without consulting the active tag
- confidence: likely

## An ignored pick can suppress scrolling on a later external selection
- where: packages/ui/src/components/Prefs/selection.ts:178 (useSelectedRow)
- scenario: The owner ignores a pick and keeps the same selection array. The effect that clears the reported path does not run. Later the owner selects that path from a separate control, after the user has scrolled away. The stale report is treated as the reason for the new selection and the form never scrolls to it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: pending report lifetime follows selection identity
- confidence: sure

## Renaming a draft map row can restore an obsolete value over an owner update
- where: packages/ui/src/components/Prefs/mapRows.ts:74 (followed)
- scenario: A controlled owner rejects removing a required key when its text is temporarily cleared. The editor keeps the blank row standing for the stored entry. If the owner then changes that entry's value, the editor updates only the value in `stands`. The visible value remains stale, and giving the row a valid key writes the stale value back. An owner update to the entry the draft represents should be reflected in the editable value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/mapRows.ts
- size: function
- cause: reconciliation updates the stored snapshot but leaves the draft value stale
- confidence: sure

## Files read

packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
packages/ui/src/components/Prefs/aliasDisabledAt.ts
packages/ui/src/components/Prefs/commitPolicy.ts
packages/ui/src/components/Prefs/compound.ts
packages/ui/src/components/Prefs/drop.ts
packages/ui/src/components/Prefs/dropMotion.ts
packages/ui/src/components/Prefs/dropTarget.ts
packages/ui/src/components/Prefs/entry.ts
packages/ui/src/components/Prefs/fragment.module.css
packages/ui/src/components/Prefs/frames.tsx
packages/ui/src/components/Prefs/groupHeading.tsx
packages/ui/src/components/Prefs/hidden.module.css
packages/ui/src/components/Prefs/hidden.tsx
packages/ui/src/components/Prefs/index.ts
packages/ui/src/components/Prefs/leafAtValues.ts
packages/ui/src/components/Prefs/leafField.ts
packages/ui/src/components/Prefs/mapRows.ts
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
packages/ui/src/components/Prefs/railWidth.tsx
packages/ui/src/components/Prefs/readout.ts
packages/ui/src/components/Prefs/registeredActions.ts
packages/ui/src/components/Prefs/renderContext.ts
packages/ui/src/components/Prefs/renderLeaf.tsx
packages/ui/src/components/Prefs/reset.tsx
packages/ui/src/components/Prefs/schema.ts
packages/ui/src/components/Prefs/scrollbar.ts
packages/ui/src/components/Prefs/selection.css
packages/ui/src/components/Prefs/selection.ts
packages/ui/src/components/Prefs/splitRows.ts
packages/ui/src/components/Prefs/stuckHeading.ts
packages/ui/src/components/Prefs/surfaceControls.ts
packages/ui/src/components/Prefs/tabRun.ts
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 10 findings, files read: 43 -->
