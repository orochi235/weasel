## Jog stories cannot restart playback after reaching the last step
- where: packages/ui/src/components/Jog/Jog.stories.tsx:36 (useLive)
- scenario: Let Steps play to its last step, then press the enabled Play button → the render immediately clears playing again, leaving the same step and the same Play button. The preview should either start playback or disable the action at the end.
- evidence: read
- severity: medium
- size: line
- cause: end-of-playback guard also cancels a fresh play request
- confidence: sure

## A list update can move draft text away from the focused input
- where: packages/ui/src/components/ListEditor/entryDraft.ts:27 (useEntryDraft)
- scenario: With idle settling off, type into B in [A, B], then let the owner insert X at the front → the draft follows B into the third input, but the second input keeps focus because ListEditor keys rows by position. The next keystroke settles B and starts editing A. Focus and the draft should follow the same entry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: function
- cause: draft position rebased independently of DOM focus
- confidence: sure

## Removing a focused row can steal focus from another control
- where: packages/ui/src/components/ListEditor/listEntries.ts:49 (useListFocus)
- scenario: In a controlled editor, remove the last row, then tab to another control while the owner is still saving the edit. When the owner commits the shorter list, the old remove button disconnects. The effect focuses the previous row even though focus has already moved to a live control elsewhere.
- evidence: read
- severity: medium
- size: line
- cause: focus movement check requires the old control to remain connected
- confidence: sure

## Keyboard reordering can interrupt IME composition
- where: packages/ui/src/components/ListEditor/listEntries.ts:91 (useEntryMoves)
- scenario: In a reorderable text list, press Alt+Up or Alt+Down while an IME composition is active. The input handler defers the event to the IME, but the row handler still prevents its default and moves the entry. The row should leave composition keystrokes to the IME as the input handler does.
- evidence: read
- severity: low
- size: line
- cause: bubbling reorder handler omits the composition guard
- confidence: sure

## A delayed replacement measurement initially renders at stale host time
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:39 (followed)
- scenario: An elapsed-time display last drew 10 seconds at host time 10000, then stays offscreen. At host time 20000 it receives a delayed measurement of 9 seconds taken at 10000 with rate 0.001. The one-second lag at the stale comparison time qualifies for a hold, so the immediate render still shows 10 seconds although the new line has already passed the hold and reached 19 seconds. A replacement should render at current host time even when the preceding display was asleep.
- evidence: read
- severity: medium
- size: line
- cause: replacement uses the previous frame or sample timestamp as present time
- confidence: sure

## Countdown story counts below zero after its minute expires
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:28 (Countdown)
- scenario: Leave the one-minute countdown open past zero → the reading continues at its negative rate indefinitely, producing negative elapsed values instead of finishing at zero.
- evidence: read
- severity: low
- size: function
- cause: countdown fixture never stops its negative rate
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

<!-- done: 6 findings, files read: 29 -->
