## The Jog story can show Play doing nothing at the last step
- where: packages/ui/src/components/Jog/Jog.stories.tsx:36 (useLive)
- scenario: Let Steps reach step 9 of 9 and click the enabled Play button → the next render immediately turns playing off because the index is still at the end, leaving the button and readout unchanged. The story should either offer replay or make Play unavailable there.
- evidence: read
- severity: low
- size: function
- cause: playback stops at the same index from which the story still offers to start it
- confidence: sure

## Enter silently chooses the first entry kind
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:120 (onKeyDown)
- scenario: Use the string editor with the Hit and Cue add kinds from the access test and press Enter in an entry → it adds Hit with no choice, although the add button offers both kinds and the prop declares no default. Enter should preserve the choice or use an explicitly declared default.
- evidence: read
- severity: low
- size: design
- cause: menu order doubles as an undeclared keyboard default
- confidence: sure

## A draft can land on the wrong duplicate after a list replacement
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: Start editing the first entry of ['*.ts', '*.ts', '*.tsx'], then have the owner remove that first entry while the draft is open → ['*.ts', '*.tsx'] still has '*.ts' at index zero, so the draft stays and blur overwrites the surviving duplicate. The replacement cannot identify which duplicate survived and should discard the ambiguous draft.
- evidence: read
- severity: medium
- size: function
- cause: matching text at the old index bypasses identity ambiguity checks
- confidence: sure

## Reordering can leave focus on a different entry
- where: packages/ui/src/components/ListEditor/listEntries.ts:23 (targetOf)
- scenario: In a reorderable string list with `entryDisabled={(i) => i === 1}`, press Alt+Down in the input at index zero → the entry moves to index one, but its destination input is disabled. Focus stays in the input at index zero, which now edits the other entry, even though the moved entry has an enabled reorder handle.
- evidence: read
- severity: medium
- size: line
- cause: input focus requests lack a handle fallback for reorder
- confidence: sure

## Delayed edits from custom controls can overwrite intervening changes
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:127 (set)
- scenario: A custom entry control starts an asynchronous picker and retains its supplied setter until the picker returns. The user adds another entry while waiting → the setter maps the list captured before the picker opened and reports a replacement that drops the addition. The edit should apply to the current entry in the current list or be discarded if its target no longer exists.
- evidence: read
- severity: medium
- size: design
- cause: setters capture a whole list snapshot and a positional target
- confidence: sure

## A stale focus request can fire on an unrelated list update
- where: packages/ui/src/components/ListEditor/listEntries.ts:46 (useListFocus)
- scenario: A controlled owner rejects a removal and keeps the same array. While the remove button still has focus, the owner later refreshes with an equal copy → the effect treats the new reference as acceptance of the old removal and moves focus to the previous input despite no removal occurring.
- evidence: read
- severity: low
- size: design
- cause: a new array reference is the only evidence of edit acceptance
- confidence: sure

## The Jog story keeps advancing after the control is disabled
- where: packages/ui/src/components/Jog/Jog.stories.tsx:38 (useLive)
- scenario: Start Steps or Beats and change the disabled or read-only arg while it is playing → the buttons stop taking input but the frame loop keeps advancing the step. The story should demonstrate the held Jog keeping the step it was showing.
- evidence: read
- severity: low
- size: function
- cause: the story's playback loop only checks playing
- confidence: sure

## A readout can shrink after its widest value was shown in a hidden-then-reopened panel
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:81 (LiveQuantity)
- scenario: Mount a paused readout with a long value in a display-none panel, then reveal the panel through CSS without a React update. The long value is visible. Replace it with a shorter paused reading → the box immediately shrinks because the mount could not measure the long value and revealing the panel did not run the layout effect. The box should retain the width it had while the long value was visible.
- evidence: read
- severity: low
- size: function
- cause: width sampling requires a React render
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

<!-- done: 8 findings, files read: 29 -->
