## An open matrix color editor can clear a setting after it becomes disabled
- where: packages/labkit/src/controls/MatrixPopover.tsx:72 (MatrixPopover)
- scenario: Open the editor for an optional color with a stored value, then change another setting so its enableIf fails while it remains visible. The field becomes disabled, but Clear still writes null. In the same situation the Inherit button can unpin an owned cell. Both actions should respect the disabled state.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: popover footer ignores row enablement
- confidence: sure

## A paired slider's typed input follows the slider's write policy
- where: packages/labkit/src/controls/fields.tsx:161 (BareControl)
- scenario: Pair a number declared as a slider and omit draftConfig. BareControl draws a typed input, but labField has already classified it as a live slider and attached the committed writer as onInput. Typing 120 can write 1 and 12 before the edit settles. A bare typed number should use the number policy and commit on Enter or blur without a draft writer.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: control changes after commit policy selection
- confidence: sure

## Dialog renderers can write directly to live config through their context
- where: packages/labkit/src/controls/inDialog.tsx:155 (inDialog)
- scenario: In a custom dialog body, use ctx.source.write(ctx.path, next) to edit the leaf, or invoke its provided ctx.reset. The underlying panel writes immediately and Cancel leaves the change behind. The dialog promises that its body's edits stay in the draft until Done.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: dialog forwards live mutation methods
- confidence: sure

## Custom row updates lose the sibling values accepted by the callback
- where: packages/labkit/src/controls/labSource.ts:181 (labRowContext)
- scenario: A custom renderer for group.width calls update((prev, siblings) => siblings?.height ?? prev) to copy the group's configured height. siblings is always undefined on both the committed and draft paths. The corresponding ctx.source.update supplies the sibling record for the same field.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: local update wrapper drops callback argument
- confidence: sure

## A unit-bearing number's summary can round away digits visible in its editor
- where: packages/labkit/src/controls/inDialog.tsx:40 (numberText)
- scenario: A typed number with a linear millimeter unit of scale 1, no explicit display or places, and a value of 1.234 shows 1.234 in the field. Its summary shows 1.23mm because it takes the unit formatter's two-place fallback instead of the typed field's full-precision display. A dialog button or matrix cell then hides precision the editor exposes.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: summary applies a different default precision
- confidence: sure

## A dialog's default summary throws on an object containing a bigint
- where: packages/labkit/src/controls/inDialog.tsx:30 (summarizeValue)
- scenario: Give an f.custom dialog a value such as { bytes: 9007199254740993n } and omit its optional summary. Rendering the dialog trigger calls JSON.stringify on the object and throws before the user can open the editor. The generic summary should handle a value the custom leaf can hold.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unguarded JSON serialization of arbitrary values
- confidence: sure

## The lab source omits the overlay schema from the shared reset policy
- where: packages/labkit/src/controls/labSource.ts:84 (createLabConfigSource)
- scenario: Create a lab source over a schema with an overlay-only setting whose stored value differs from its default, and ask sourceIsAtReset about that target path. The helper reports true because the source exposes no over schema, yet calling source.reset on the same path writes its default through the private root lookup.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: overlay schema stays private to source methods
- confidence: sure

## Resetting the root creates a write for every changed leaf
- where: packages/labkit/src/controls/labSource.ts:102 (createLabConfigSource)
- scenario: Edit two root settings and call the exported source's reset(['']). A caller using the panel's normal per-write undo tracking receives two writes and needs two undos, although PrefsSource.reset promises one step and a nested group reset already emits one aggregate write.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/path.ts, packages/labkit/src/config/autoConfig.ts
- size: design
- cause: root reset falls back to per-leaf writes
- confidence: sure

## Resetting a group can pin a read-only auto value
- where: packages/labkit/src/controls/labSource.ts:112 (createLabConfigSource)
- scenario: A resettable group contains an unpinned numeric readout and a changed editable field. Resetting the group should only restore the editable field. prefResets excludes the readout, so it never receives a preservation sentinel in the aggregate write. applyConfigWrite drops its auto path and it starts showing its pinned value.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: reset eligibility also limits auto-state preservation
- confidence: sure

## Files read
packages/labkit/src/controls/MatrixPopover.tsx
packages/labkit/src/controls/MatrixRow.tsx
packages/labkit/src/controls/MatrixSlot.tsx
packages/labkit/src/controls/PanelEditing.stories.tsx
packages/labkit/src/controls/ResetGroup.tsx
packages/labkit/src/controls/boundAction.ts
packages/labkit/src/controls/controlPack.ts
packages/labkit/src/controls/fieldChoices.ts
packages/labkit/src/controls/fields.tsx
packages/labkit/src/controls/inDialog.tsx
packages/labkit/src/controls/index.ts
packages/labkit/src/controls/labSource.ts

<!-- done: 9 findings, files read: 12 -->
