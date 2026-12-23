## Jog stories undo Play immediately at the final step
- where: packages/ui/src/components/Jog/Jog.stories.tsx:36 (useLive)
- scenario: Open Steps, scrub to step 9, and press the enabled Play button. The story sets playing and immediately clears it during render, so the button does nothing. It should either restart playback or show that playback cannot start at that position.
- evidence: read
- severity: low
- size: function
- cause: the story rejects playback at a position where Jog still offers Play
- confidence: sure

## ListEditor keeps an ambiguous draft when a duplicate stays at the same index
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: Start editing the first "a" in ["a", "b"] with idle settling off, then have the owner insert another "a" at the front. The old index still contains "a", so the draft stays on the inserted entry and blur can overwrite it. The documented reconciliation drops the draft when several entries match.
- evidence: read
- severity: medium
- size: line
- cause: the same-index shortcut bypasses the uniqueness check
- confidence: sure

## ListEditor can steal focus after a deferred edit
- where: packages/ui/src/components/ListEditor/listEntries.ts:49 (useListFocus)
- scenario: Request a removal that the owner commits asynchronously, then tab from its remove button to a control outside the editor before the commit. If the commit unmounts the original button, the connected check fails even though the outside control still has focus, and the effect pulls focus back to the editor.
- evidence: read
- severity: medium
- size: line
- cause: the focus guard depends on the old element surviving the edit
- confidence: sure

## LiveQuantity draws a delayed replacement at the last paint time
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:39 (followed)
- scenario: A bytes display last repainted at host time 1,000 ms. At 1,800 ms it receives a faster-running measurement taken at 1,200 ms. The replacement first renders at 1,200 ms, omitting 600 ms of growth at the new rate. It also decides whether to hold at that stale time. The initial render advances a lagged measurement to the current host time, and replacements should likewise account for elapsed time.
- evidence: read
- severity: medium
- size: function
- cause: replacement time excludes the current host clock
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

<!-- done: 4 findings, files read: 29 -->
