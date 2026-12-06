## A `+=`/`-=` typed into a mixed field of an object leaf in a mixed form clears the field instead of offsetting it
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:43 (objectFieldContext, `update` when `atOwnPath`)
- scenario: a form whose values stand for several targets (`ctx.mixed` true, `setValueAt` given) draws an object leaf; one number field is mixed, so `value` is `undefined`. The user types `+=5`. `useUnitTyping` calls `onOffset(5)` (meant for exactly this mixed case, per `fieldTypes.ts:86`), and `numberFieldProps`' offset runs `update((prev) => typeof prev === 'number' ? … : prev)`. Here `update` is `fn => atOwnPath(path, fn(value, held))`, so `prev` is the shared `undefined` and the result `undefined` is written with `setValueAt(path, undefined)`. That clears the field on every target. It should move each target's own number, or at least leave the field alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: per-target update collapsed onto one shared value
- confidence: likely

## A union's variant fields lose the drafts' `cancel`, so Escape mid-drag leaves the drafted value
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:139 (renderLeaf, union branch)
- scenario: on a panel (slider live, drafts on), a union leaf draws its chosen variant through `parts.object`. The context it passes rebuilds `drafts` as `{ update: draft, setValue }` and drops `ctx.drafts.cancel`. `objectFieldContext` then copies `cancel: ctx.drafts?.cancel` (undefined), and `withDrafts` gets no `cancel`. The user drags a slider inside the variant and presses Escape: the drafts already written are not put back, and the field stays at the dragged value outside undo. A plain object leaf's field puts them back.
- evidence: read
- severity: medium
- size: line
- cause: drafts object rebuilt without `cancel`
- confidence: sure

## A `--wzl-motion-fast` of `0ms` still slides drop reflows for 120 ms
- where: packages/ui/src/components/Prefs/dropMotion.ts:94 (useDropMotion)
- scenario: a theme sets `--wzl-motion-fast: 0ms` (or `0s`) to turn motion off. `milliseconds` returns 0, and `0 || 120` takes the fallback, so every row still animates for 120 ms. Only a missing or unparseable token should fall back. A zero should mean no slide.
- evidence: read
- severity: low
- size: line
- cause: `||` treats 0 as missing
- confidence: sure

## A pick the consumer ignores stops the next programmatic selection from scrolling into view
- where: packages/ui/src/components/Prefs/selection.ts:144 (useSelectedRow)
- scenario: `report` sets `reported.current = path`, and only the effect keyed on `selectedKey`/`lead` clears it. Suppose `onSelect` declines a pick, for example a press on a group the app does not select, so `selected` never changes. `reported` then stays set. When the app later sets the selection itself (search result, rail), the effect sees `reported.current !== null` and treats it as a reader pick under the pointer. It sets `pending = false`, so the row is not scrolled into view.
- evidence: read
- severity: low
- size: function
- cause: stale reported-pick flag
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
