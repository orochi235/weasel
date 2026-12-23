## Jog stories keep advancing when held
- where: packages/ui/src/components/Jog/Jog.stories.tsx:38 (useLive)
- scenario: Start the Steps story playing at step 3, then set its disabled or readOnly arg. The transport buttons stop accepting input, but the story keeps advancing every 250 ms because the playback loop still sees playing as true. The held preview should keep showing its current step.
- evidence: read
- severity: low
- size: function
- cause: playback loop ignores story hold args
- confidence: sure

## A duplicate introduced at the old position can inherit another entry's draft
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: Type into the first entry of ['*.ts', '*.tsx'] without settling, then have the owner insert another '*.ts' before it. The old index still holds '*.ts', so the pending text stays on the newly inserted row and idle or blur writes it there. The documented ambiguity rule calls for dropping the draft when multiple entries match.
- evidence: read
- severity: medium
- size: function
- cause: old-position match bypasses ambiguity check
- confidence: sure

## An ignored edit can move focus on a later unrelated update
- where: packages/ui/src/components/ListEditor/listEntries.ts:46 (useListFocus)
- scenario: A controlled editor validates an add and declines it while keeping the same value array. With focus still on Add, a later reload returns a new array with the same entries. The pending add request survives the rejection and can focus the requested index on an unrelated update, for example if the reload adds another entry at that index.
- evidence: read
- severity: low
- size: design
- cause: array identity is treated as acknowledgment of a specific edit
- confidence: sure

## Jog stories take two Previous clicks after reducing the count
- where: packages/ui/src/components/Jog/Jog.stories.tsx:37 (useLive)
- scenario: In Steps, seek to step 9, pause, and reduce the count arg to 5. Jog displays step 5 by clamping index, but the story retains index 8. Previous subtracts one from 8 and then clamps to index 4, so the first click stays at step 5 instead of showing step 4.
- evidence: read
- severity: low
- size: function
- cause: relative stepping uses the index before the display clamp
- confidence: sure

## A replacement reading can render against an old clock before catching up
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:39 (followed)
- scenario: Mount a paused value of zero, then ten seconds later replace it with a running measurement of 20 seconds taken two seconds earlier. The replacement first draws 20 seconds because the render time is advanced only to the measurement timestamp. The effect then requests a frame to catch up to 22 seconds. The replacement's first render should account for its measurement age, just as the initial render does.
- evidence: read
- severity: low
- size: line
- cause: replacement render time omits the current host time
- confidence: sure

## Files read

packages/ui/src/components/Jog/Jog.stories.module.css
packages/ui/src/components/Jog/Jog.stories.tsx
packages/ui/src/components/Jog/Jog.tsx
packages/ui/src/components/Jog/JogAlong.module.css
packages/ui/src/components/Jog/JogAlong.tsx
packages/ui/src/components/Jog/index.ts
packages/ui/src/components/Jog/jogScrub.ts
packages/ui/src/components/KeymapHint/KeymapHint.module.css
packages/ui/src/components/KeymapHint/KeymapHint.stories.tsx
packages/ui/src/components/KeymapHint/KeymapHint.tsx
packages/ui/src/components/KeymapHint/index.ts
packages/ui/src/components/Legend/Legend.module.css
packages/ui/src/components/Legend/Legend.stories.tsx
packages/ui/src/components/Legend/Legend.tsx
packages/ui/src/components/Legend/index.ts
packages/ui/src/components/ListEditor/AddEntry.tsx
packages/ui/src/components/ListEditor/ListEditor.module.css
packages/ui/src/components/ListEditor/ListEditor.stories.tsx
packages/ui/src/components/ListEditor/ListEditor.tsx
packages/ui/src/components/ListEditor/entryDraft.ts
packages/ui/src/components/ListEditor/index.ts
packages/ui/src/components/ListEditor/listEntries.ts
packages/ui/src/components/LiveQuantity/LiveQuantity.module.css
packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx
packages/ui/src/components/LiveQuantity/LiveQuantity.tsx
packages/ui/src/components/LiveQuantity/index.ts
packages/ui/src/components/MenuButton/MenuButton.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.tsx

<!-- done: 5 findings, files read: 29 -->
