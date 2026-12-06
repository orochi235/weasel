## A union variant's fields lose the drafts' `cancel`, so a canceled slider drag leaves its drafts written
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:126 (renderLeaf, union branch)
- scenario: a panel (sliders live, drafts on) draws a `union` leaf; the user drags a slider of the chosen variant's field and presses Escape. The union branch rebuilds `drafts` as `{ update, setValue }` and drops `ctx.drafts.cancel`, so `objectFieldContext` passes `cancel: undefined` on and `withDrafts` gets no cancel: the draft values stay written instead of being put back. A plain object leaf's fields keep `cancel` (objectFieldContext.ts:56).
- evidence: read
- severity: medium
- size: line
- cause: option dropped when rebuilding drafts
- confidence: sure

## A `+=`/`-=` offset typed into a mixed field of an object on a multi-target form clears the field on every target
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:44 (objectFieldContext, `update` via `atOwnPath`)
- scenario: a form whose values stand for several targets (`ctx.mixed`), an object leaf with a number field whose values differ. The field's `value` is `undefined` (mixed). Typing `+=5` calls `onOffset` → `update(prev => typeof prev === 'number' ? … : prev)`; with `split` true, `update` is `atOwnPath(path, fn(value, held))`, so `fn` gets `undefined`, returns `undefined`, and `setValueAt(path, undefined)` wipes the field on every target. It should either offset each target from its own value or not offer `onOffset` on this path. Same path also feeds an encoding's per-node write the one `held` (undefined when mixed) as every node's siblings.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: per-node update collapsed onto one shared value
- confidence: sure

## An object entry's fields stay enabled when the entry itself is disabled
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:66 (objectFieldContext), packages/ui/src/components/Prefs/entry.ts:48 (entryConditions)
- scenario: a list of objects whose item `enableIf` fails for one entry, or a list disabled through `ctx.disabled`. `entryConditions` sets the entry's `disabled` true but its `disabledAt` answers only `own.disabled.has(at)` or the parent's `disabledAt(asked(at))`, never the entry's own disabled state. `objectFieldContext` prefers `disabledAt(path)` over `ctx.disabled` whenever `disabledAt` exists, so each field reads enabled unless the condition set names that field path explicitly. Same precedence in the union branch of renderLeaf: a disabled union passes `disabled: true` to its variant's fields, which `objectFieldContext` ignores when a form supplies `disabledAt` that does not name variant fields.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/entry.ts
- size: line
- cause: disabledAt ignores the holder's own disabled flag
- confidence: likely

## An entry's `hidden` mark ignores the conditions over the entry
- where: packages/ui/src/components/Prefs/entry.ts:51 (entryConditions)
- scenario: on a `markHidden` surface, an entry whose item `showIf` fails (`own.hidden.has(entryPath)`) or whose `*` step is hidden for every entry (`hiddenAt(every)`) gets `hidden: ctx.hidden`, so it draws unmarked. `disabled` and `active` on the lines around it fold in both `own` and the `every` path; `hidden` alone does not.
- evidence: read
- severity: low
- size: line
- cause: hidden not computed like disabled/active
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

<!-- done: 4 findings, files read: 39 -->
