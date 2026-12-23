## Jog story advances playback while held
- where: packages/ui/src/components/Jog/Jog.stories.tsx:38 (useLive)
- scenario: Start playback in Steps and enable disabled or readOnly in the story controls → the readout keeps advancing four times a second until the end, even though the held story is supposed to show a fixed step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: playback loop ignores hold props
- confidence: sure

## An external reorder can leave the draft and the typing caret on different rows
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: With idle settling off, type into the first of two distinct strings, then have the owner reverse them while the input is focused. The draft follows the original string to the second row, but index-keyed inputs leave the caret in the first row. The next keystroke edits the other string and commits the first draft in the background. Continued typing should keep editing the original entry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: design
- cause: draft relocation without focus relocation
- confidence: sure

## Replacing a row with an equal string can transfer an open draft to a different entry
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: Begin typing over the first value of ['*.ts', '*.ts', '*.tsx'] with idle settling off, then have the owner remove that first entry. The remaining '*.ts' occupies the same index, so the uniqueness check is skipped and blur overwrites the surviving entry with the removed entry's draft. The old draft cannot be safely attributed to that survivor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-position text bypasses draft ownership check
- confidence: sure

## Removing a row can steal focus back from an unrelated control
- where: packages/ui/src/components/ListEditor/listEntries.ts:49 (useListFocus)
- scenario: A host delays applying a removal. Click Remove on the last row, then tab to a control outside the editor before the host commits. When the pressed button unmounts, its isConnected becomes false and the focus effect moves focus to the previous row anyway. The user's later focus choice should survive the commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: disconnected origin bypasses focus-movement check
- confidence: sure

## A long legend label overflows a narrow host
- where: packages/ui/src/components/Legend/Legend.module.css:16 (.row)
- scenario: In a narrow chart sidebar, use a label such as “Projected operating costs for the next quarter.” The forced nowrap and flex item's automatic minimum width extend the label outside the sidebar even though it has ordinary word breaks and space for another line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: forced unbroken label width
- confidence: sure

## Jog story steps from the hidden index after the count shrinks
- where: packages/ui/src/components/Jog/Jog.stories.tsx:46 (useLive)
- scenario: In Long, scrub to step 100, then set count to 9 through story controls. Jog shows 9/9, but Previous computes from the old index and clamps back to 9/9. The first Previous press should show 8/9.
- evidence: read
- severity: low
- fix:
- size: line
- cause: step callback uses unclamped state
- confidence: sure

## A curved Jog caption can push the transport off the curve
- where: packages/ui/src/components/Jog/JogAlong.tsx:40 (JogAlong)
- scenario: In AlongTopRim replace “intro” with the full caption from Long, or a longer snapshot description. The caption wrapper contributes its full max-content width before the scrubber gets space. The row overflows the rim and moves the buttons, while the straight Jog gives its caption leftover space and truncates it to keep the controls in place.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Jog/JogAlong.module.css
- size: function
- cause: unbounded caption reservation
- confidence: sure

## LiveQuantity can shrink after a paused readout is revealed
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:82 (LiveQuantity)
- scenario: Mount a paused hour-long duration inside a panel hidden with display:none, then reveal the panel by changing an ancestor's CSS. The hidden layout supplied no usable intrinsic width, and revealing the paused readout schedules no component render. A subsequent update to a shorter duration measures only the new string, so neighboring content shifts even though the longer readout was visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: width sampled only on React commits
- confidence: likely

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
