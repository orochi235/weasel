## A union variant's fields lose the drafts' `cancel`, so a canceled slider drag inside a union leaves its draft values written
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:126 (renderLeaf, union branch)
- scenario: a panel (slider live, writes as drafts) draws a `union` leaf whose chosen variant has a number field with `control: 'slider'`. The union branch rebuilds `drafts` as `{ update: draft, setValue }` and drops `ctx.drafts.cancel`. `objectFieldContext` then carries `cancel: ctx.drafts?.cancel` (undefined), so `withDrafts` gets no `cancel`, and pressing Escape mid-drag runs only the field's own `onCancel`. The values the drag wrote through the drafts writer stay on the target. The same slider in a plain object leaf (not under a union) puts them back, because there `objectFieldContext` passes `cancel` through.
- evidence: read
- severity: medium
- size: line
- cause: option dropped when rebuilding drafts
- confidence: sure

## An offset typed into a mixed object field in a form erases the field
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:42 (objectFieldContext, `update` at own path)
- scenario: a form whose values are `mixed` (one values map standing for several targets) draws an object leaf with a number field. Where `split` holds, `update` is `fn => setValueAt(path, fn(value, held))`, and `value` is `undefined` because the field is mixed. `numberFieldProps` gives the control an `onOffset` whenever `update` exists, and that offset calls `update(prev => typeof prev === 'number' ? … : prev)`. Typing `+=5` runs `fn(undefined)`, which returns `undefined`, and `setValueAt(path, undefined)` clears the field for every target. It should either leave the field alone or not offer an offset where it can't read each target's own number.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: per-target update collapsed onto one shared value
- confidence: likely

## A font field inside an object leaf never reads its own object's weight, slant or family
- where: packages/ui/src/components/Prefs/leafField.ts:27 (leafField)
- scenario: `leafField` always sets `fontVariant` (an object, so always truthy) and always sets the `fontFamily` key. As a result, `fontFamilyProps`' fallback `state.fontVariant ? … : siblings?.fontWeight` and `fontWeightProps`' `'fontFamily' in state ? … : siblings?.fontFamily` can never fall back to `siblings`. For a field of an object leaf (`objectFieldContext` passes `siblings: held`), the weight and family are read from `ctx.source.valueAt('obj.fontWeight')`. A selection source answers that through `getOwn(leaves, path)` and the consumer's `read`, which may not be keyed by an object's field paths. When it isn't, the family preview and the weight list come back for 400/normal and no family, even though the object holds a weight and a family.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/leafField.ts
- size: line
- cause: always-present override hides siblings fallback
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

<!-- done: 3 findings, files read: 39 -->
