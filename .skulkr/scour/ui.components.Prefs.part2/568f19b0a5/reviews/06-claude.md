## A union's variant fields lose the drafts' `cancel`, so a canceled slider drag inside a union keeps what its drafts wrote
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:126 (renderLeaf, union branch)
- scenario: a panel (`surface: 'panel'`, sliders live through drafts) draws a `union` leaf whose chosen variant has a number field with `control: 'slider'`. The union branch rebuilds `drafts` as `{ update: draft, setValue }` with no `cancel`. `objectFieldContext` then hands the field `cancel: ctx.drafts?.cancel` (undefined), and `leafField` → `withDrafts(..., ctx.drafts.cancel)` gets no cancel, so the field's `onCancel` is only its own. Dragging the slider and pressing Escape leaves the drafted value on the scene, where the same field in a plain `object` leaf (whose drafts keep `cancel`) is put back. The option is dropped on this one path.
- evidence: read
- severity: medium
- size: line
- cause: drafts object rebuilt without `cancel`
- confidence: sure

## A `+=`/`-=` typed into a mixed field of an object leaf in a mixed form writes `undefined` over every target
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:42 (objectFieldContext, `update` via `atOwnPath`)
- scenario: a form over a values map marked `mixed` (or `mixedAt(ctx.path, true)`), with `setValueAt`, draws an object leaf's number field whose values differ, so `value` is `undefined`. `leafField` passes `update` into `numberFieldProps`, which offers `onOffset`; typing `+=5` calls `update(prev => typeof prev === 'number' ? … : prev)`. Under `split`, `update` is `fn => setValueAt(path, fn(value, held))`, so `prev` is the shared `undefined`, `fn` returns `undefined`, and `setValueAt(path, undefined)` clears the field for all targets. It should leave the values alone (numberFieldProps' rule: "one holding none is left as it is"), or not offer an offset where the per-target values are unknown.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: per-node update collapsed onto a shared undefined value
- confidence: likely

## Files read
packages/ui/src/components/Prefs/UnionPicker.module.css
packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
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
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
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
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 2 findings, files read: 39 -->
