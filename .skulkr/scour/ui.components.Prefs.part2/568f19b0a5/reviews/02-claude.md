## A union variant's drafted fields lose the drafts' `cancel`, so a canceled slider drag in a union leaves its drafts written
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:121 (renderLeaf, union branch)
- scenario: a panel (slider live, drafts on) draws a `union` leaf whose chosen variant has a slider field. The union branch rebuilds `ctx.drafts` as `{ update: draft, setValue }`, dropping `ctx.drafts.cancel`. `objectFieldContext` then passes `cancel: ctx.drafts?.cancel` (undefined) to the field, and `leafField` hands `withDrafts` an undefined `cancel`. Dragging the slider and pressing Escape runs only the field's own `onCancel`; the values the drafts wrote during the drag stay on the scene, where a slider on a plain object leaf (whose drafts keep `cancel`) is put back.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: line
- cause: drafts object rebuilt without `cancel`
- confidence: sure

## An entry's `disabledAt` ignores the entry's own `disabled`, so the fields of a disabled object entry can stay enabled
- where: packages/ui/src/components/Prefs/entry.ts:48 (entryConditions)
- scenario: a list or map of `object` items is drawn with `ctx.disabled` true (or the entry disabled by `disabledAt(every)` or by its item's conditions, `own.disabled.has(entryPath)`), and `disabledAt` and/or `entryAt` is present. `entryConditions` returns `disabled: true` for the entry but a `disabledAt` that answers only `own.disabled.has(at) || disabledAt(asked(at))`. `objectFieldContext` decides each field's state by `disabledAt` alone when one is given (`disabled: ctx.disabledAt ? ctx.disabledAt(path) : ctx.disabled`), so a field the entry's paths don't name individually is drawn enabled under a disabled entry. `PrefControl` already guards the same rule ("A field answers by `disabledAt` alone, so a disabled control has to answer every path disabled"); `entryConditions` does not fold the entry's `disabled` into the `disabledAt` it returns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: line
- cause: entry-level disabled not folded into disabledAt
- confidence: likely

## An entry's `hidden` ignores the conditions over the entry itself, unlike its `disabled` and `active`
- where: packages/ui/src/components/Prefs/entry.ts:51 (entryConditions)
- scenario: `disabled` and `active` for an entry consult `disabledAt(every)` / `own.disabled.has(entryPath)` and `activeAt(every)` / `own.active.has(entryPath)`, but `hidden` is just `ctx.hidden`. An entry hidden for every entry (`hiddenAt('list.*')`) or by its own item's conditions (`own.hidden.has(entryPath)`) is told `hidden: false`, so a surface drawing with `markHidden` draws it without the mark. One decision answered two ways in one function.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/entry.ts
- size: line
- cause: hidden not computed like disabled/active
- confidence: likely

## A row inside nested sticky sections is tested against the outermost section's title, not the one stuck over it
- where: packages/ui/src/components/Prefs/dropTarget.ts:107 (measure)
- scenario: a form with a section that contains another sticky-headed section. `cover: sections.findIndex((s) => s.el !== el && s.el.contains(el))` picks the first section in document order that contains the box, which is the outermost one. While scrolled so the inner section's title sticks over rows of the inner section, `hit` treats a point under that inner title as visible and returns a drop beside a row the reader cannot see, and instead blanks points under where the outer title would sit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/dropTarget.ts
- size: line
- cause: first, not nearest, containing section chosen
- confidence: likely

## A selection the reader reports that the owner does not adopt stops the next external selection from scrolling into view
- where: packages/ui/src/components/Prefs/selection.ts:142 (useSelectedRow)
- scenario: `report` sets `reported.current = path`, which is cleared only by the effect keyed on `[selectedKey, lead]`. If `onSelect` leaves `selected` unchanged (a consumer that only records or rejects the pick), `reported` stays set. The next selection set from outside (a canvas pick, a search) runs the effect with `reported.current !== null`, so `pending` is false and `shown` is not scrolled to, though the reader made no pick for it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: report flag outlives the pick it was for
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

<!-- done: 5 findings, files read: 39 -->
