# Findings: ui.components.Select

## An 'over' list that has to scroll to its selected row lands that row off the trigger
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:56 (AlignOverTrigger, layout effect)
- scenario: a Select with more rows than fit in the list's 280px `max-height` (the stories' twelve `MONTHS`, a font list), with a late row selected (`Nov`), opened with the default `popup='over'`. The layout effect measures `row.top - box.top` while the list is still scrolled to the top, so the selected row sits below the list's visible area, and it computes `offset` from that. React Aria scrolls the focused (selected) row into view afterward, from a passive effect run when the list autofocuses. That scroll re-renders nothing that reaches `AlignOverTrigger`: its effect re-runs only when `Select` re-renders, and the last pass already matched `applied`. The scroll moves the row up by the scrolled distance, so the selected row ends up that far above the trigger. It should land on the trigger. The effect needs to measure after the scroll (or count `scrollTop`), or re-run when the list scrolls.
- evidence: read (the order of React Aria's autofocus and scroll is from memory of `useSelectableCollection`, not checked: no node_modules in this tree; no test in the area covers a list that scrolls)
- severity: medium
- fix: packages/ui/src/components/Select/alignOverTrigger.tsx
- size: function
- cause: measured before the list scrolls to its selected row
- confidence: likely

## A `width='fit'` select that mounts with a value never measures React Aria's placeholder, so it grows once the value is cleared
- where: packages/ui/src/components/Select/Select.tsx:245 (TriggerValue / Report), 173 (keepsHint/ownHint)
- scenario: `<Select width="fit" options={[{value:'r',label:'Red'}]} selectedKey="r" />` with no `placeholder`. `Report` renders only while the placeholder shows, so `ownHint` stays `undefined` and the sizer holds just "Red". When the consumer later sets `selectedKey={null}`, the placeholder "Select an item" shows, `Report` hands it up, and the trigger widens. That contradicts the prop's promise that a fit trigger "never resizes on select". The test "keeps measuring React Aria's placeholder once a value is chosen" covers only the opposite order (null first, then a value).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: hint learned only from a rendered placeholder
- confidence: sure

## The opening press is cleared, and its release swallowed, by any pointer's lift, not the pointer that pressed
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:186 (useTriggerPress `lifted`), 160 (useKeepOpeningRelease `onUp`)
- scenario: with two pointers down (touch plus pen, or two fingers on a device that reports a non-touch type), a `pointerup` from the other pointer clears `pressRef`. `onUp` then treats that other pointer's release as the opening click: it calls `preventDefault`/`stopPropagation` on it and dispatches a `pointercancel` carrying that pointer's id. Neither handler compares `e.pointerId` with the press's own pointer.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/alignOverTrigger.tsx
- size: line
- cause: Press records no pointerId
- confidence: sure

## An `options` section's React key `section-<i>` can collide with an option whose value is that text
- where: packages/ui/src/components/Select/Select.tsx:290 (SelectList)
- scenario: `options={[{ value: 'section-1', label: 'A' }, { title: 'T', options: [...] }]}`. The group at index 1 gets key `section-1`, which is also the top-level option's key (`String(o.value)` in `renderOption`). React warns about the duplicate key, and React Aria, which takes an item's id from its key when the item has no `id`, builds two collection nodes with one id. `assertDistinct` checks option values only, so nothing names the clash.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx
- size: line
- cause: section key shares option key space
- confidence: likely

## Files read
packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx

<!-- done: 4 findings, files read: 11 -->
