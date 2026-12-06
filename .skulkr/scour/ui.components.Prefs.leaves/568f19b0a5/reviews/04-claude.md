## A union variant's fields lose the drafts' `cancel`, so a canceled slider drag inside a union leaves its drafted value
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:117 (renderLeaf, `union` arm)
- scenario: a panel (slider live, writes through drafts) draws a `union` leaf whose chosen variant has a number field with `control: 'slider'`. The union arm rebuilds `drafts` as `{ update: draft, setValue }` and drops `ctx.drafts.cancel`. `objectFieldContext` then forwards `cancel: ctx.drafts?.cancel` (undefined), and `leafField` → `withDrafts(..., ctx.drafts.cancel)` gets no cancel. Dragging the slider and pressing Escape runs the field's own `onCancel` but never puts back what the drafts wrote, so the scene keeps the mid-drag value outside undo. The same slider on a plain object leaf (no union) does revert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: line
- cause: drafts object rebuilt without `cancel`
- confidence: sure

## A `+=`/`-=` offset typed into a mixed field of an object written at its own path clears the field on every target
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:45 (objectFieldContext, `update` via `atOwnPath`)
- scenario: where the object leaf is split (`ctx.mixed` or `mixedAt(ctx.path, true)`), `update` is `fn => setValueAt(path, fn(value, held))`, with `value` undefined (the field reads mixed) and `held` undefined. `numberFieldProps`'s `onOffset` calls `update(prev => typeof prev === 'number' ? … : prev)`, which returns `undefined`, so typing `+=5` into a mixed number field writes `undefined` at the field's path — removing the field — instead of moving each target from its own number or leaving it. The same applies to an enum/boolean `encoding` written through `perNodeState`'s `update`: every target is written from `siblings` undefined.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: per-node update collapsed onto one shared undefined prev
- confidence: likely

## A selection report the host ignores suppresses scrolling for the next selection that arrives from elsewhere
- where: packages/ui/src/components/Prefs/selection.ts:150 (useSelectedRow)
- scenario: `report` sets `reported.current = path`; only the effect keyed on `selectedKey`/`lead` clears it. If the host's `onSelect` declines the pick (read-only, or it normalizes to the same selection), the effect never runs, `reported` stays set, and the next selection made programmatically (a search jump, a rail link) is treated as the reader's own pick: `pending` stays false and the row is not scrolled into view.
- evidence: read
- severity: low
- size: function
- cause: stale `reported` flag never cleared without a selection change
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
