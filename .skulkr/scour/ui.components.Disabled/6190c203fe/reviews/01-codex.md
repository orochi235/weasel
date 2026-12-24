## React Aria fields announce a reason-held disabled control as read-only
- where: packages/ui/src/components/Disabled/racHold.ts:22 (racHold)
- scenario: Focus the Name input in the WithReason story. The translation sends the same read-only interaction prop as it does for a read-only input and adds only a CSS data attribute to distinguish disabled. The reason is available, but the focused input has read-only semantics instead of announcing that it is disabled while remaining reachable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Input/Input.tsx, packages/ui/src/components/TextArea/TextArea.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: disabled semantics lost in React Aria translation
- confidence: sure

## A nested reason marker forgets reasons still told by ancestors
- where: packages/ui/src/components/Disabled/Disabled.tsx:115 (ReasonTold)
- scenario: Nest a reason-telling read-only composite within a reason-telling read-only row using a different reason, then give a nested field the row's reason explicitly. The inner provider replaces the row's marker, so the field adds another description and tooltip for the reason the row already tells. An undefined marker likewise erases an outer marker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: context tracks only one told reason
- confidence: sure

## Removing the focused child can leave the hold tooltip open
- where: packages/ui/src/components/Disabled/HoldReason.tsx:32 (useHoldReason)
- scenario: Focus a row inside a reason-held ItemList, then remove that row through a data update while leaving the list mounted and the pointer elsewhere. Removing the focused DOM node can move focus to the body without dispatching focusout on that node. The binding sees the same list root and reason and keeps the old focused flag, leaving the tooltip visible after focus has gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus state only reconciled when the root or reason changes
- confidence: likely

## Held test paths can mask a write or leave later paths untested
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:43 (expectRefused)
- scenario: The SwatchStrip subject checks only the final first color in the recents store. If the held Orange palette click accidentally records Orange without reporting a callback, and the later recent click accidentally moves the original green back to the front, the final wrote() check passes even though the held paths wrote to the store. The enabled case already mounts each path independently, and the held cases need the same isolation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared mount and one final assertion across input paths
- confidence: sure

## The shared suite can pass with missing description targets
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:105 (describeHold)
- scenario: A subject returns an empty described() list only in its read-only or nested state because its search for the focus target stops matching. The per-target description assertions run zero times and the case passes even if a reachable control has lost its accessible description.
- evidence: read
- severity: low
- fix:
- size: line
- cause: vacuous per-target assertions
- confidence: sure

## Removing an optional callback retains its closure for the lifetime of the control
- where: packages/ui/src/components/Disabled/heldCallbacks.ts:76 (createCallbackGate)
- scenario: Keep a ColorField mounted across a document change. Its old optional onInput closure captures the previous document, and the new document uses only onChange. The gate skips the now-undefined onInput and retains the old entry in made indefinitely, even after any active edit ends. The previous document can stay retained until the field unmounts or gets another onInput.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback cache entries are never evicted when props disappear
- confidence: sure

## Files read

packages/ui/src/components/Disabled/Disabled.stories.tsx
packages/ui/src/components/Disabled/Disabled.tsx
packages/ui/src/components/Disabled/HoldReason.tsx
packages/ui/src/components/Disabled/controlHold.tsx
packages/ui/src/components/Disabled/held.css
packages/ui/src/components/Disabled/heldCallbacks.ts
packages/ui/src/components/Disabled/index.ts
packages/ui/src/components/Disabled/nativeHold.ts
packages/ui/src/components/Disabled/racHold.ts
packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx

<!-- done: 6 findings, files read: 10 -->
