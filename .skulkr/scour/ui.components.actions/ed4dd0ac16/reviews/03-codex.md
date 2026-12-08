## A preview ends while the other input still holds it open
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:115 (ActionButton)
- scenario: Tab onto a preview button, move the pointer over it, then move the pointer away without changing focus. Pointer leave tears down the preview even though the button still has keyboard focus. Blurring while still hovered likewise tears it down.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts
- size: function
- cause: hover and focus share one undifferentiated preview state
- confidence: sure

## Distinct action states can produce the same subscription snapshot
- where: packages/ui/src/components/ActionBar/useActionStates.ts:39 (useActionStates)
- scenario: For two disabled actions with undefined active states, change their reasons from ["A", "B,true/undefined/C"] to ["A,true/undefined/B", "C"] via a dependency update. The joined snapshot stays identical, so existing trigger descriptions can remain stale until another render. Each reason should update independently.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unescaped delimiters in snapshot serialization
- confidence: sure

## Hiding a row button's label removes its full-width row styling
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:87 (ActionButton)
- scenario: Render an action with an icon, form="row", and labeled={false}. The button becomes an unbordered square with bar styling because the row class is skipped. The row should still span its container with the label hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: row layout depends on label visibility
- confidence: sure

## Toolbar state ignores the world point carried by a variant
- where: packages/ui/src/components/ActionBar/useActionStates.ts:33 (useActionStates)
- scenario: Give a variant params.world = { x: 20, y: 10 } and an enabled predicate that requires a world point. The toolbar disables the variant because it passes undefined as the point, while triggering the same action with the variant params passes params.world and succeeds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: availability and invocation resolve the point differently
- confidence: sure

## Switching the action can leave the old edit's draft on screen
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:33 (useActionEdit)
- scenario: Preview 8 for action A while its controlled value is 5, then reuse the mounted control for action B, also with controlled value 5. useOngoingAction ends A's run when the id changes, but useEditDraft still draws 8 because its base value equals B's value. The newly bound control should draw B's 5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft lifetime tracks only the controlled value
- confidence: sure

## A settings change drops sibling defaults from nested variant params
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings)
- scenario: A variant supplies { stroke: { cap: 'round' } } and the settings schema uses the default params mapper. Changing stroke.width to 3 produces { stroke: { width: 3 } }, and the trigger loses cap because the entire stroke object is replaced. The variant's cap should still reach the action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow spread of nested params
- confidence: sure

## A borderless Callout still draws a stroked arrow edge
- where: packages/ui/src/components/Callout/Callout.module.css:232 (.arrow svg)
- scenario: Open a Callout with stance="clarify" under the shipped weasel theme. Its stance token sets the panel border width to zero, but the arrow retains a solid one-pixel outline. Changing to a dashed border similarly keeps the arrow solid.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the arrow stroke ignores stance border width and style
- confidence: sure

## Editing the Grades story args resets which Callout is open
- where: packages/ui/src/components/Callout/Callout.stories.tsx:34 (Grades)
- scenario: Select the Danger Callout and change a live story arg such as placement. The render callback constructs a new Row component type on every render, so React remounts it and resets the open grade to Info. The current grade should remain selected as its props update.
- evidence: read
- severity: low
- fix:
- size: function
- cause: component type created inside story render
- confidence: sure

## The ActionBar docs promise that a disabled action still runs from its shortcut
- where: packages/ui/src/components/ActionBar/ActionBar.tsx:60 (ActionBar)
- scenario: Bind Delete to an action whose enabled predicate returns 'selection-required' with an empty selection. The documentation says the keybinding still fires, but the dispatcher evaluates the predicate on the keystroke and skips the action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation omits the keybinding's enablement gate
- confidence: sure

## The settings form exceeds its positioning boundary in a narrow host
- where: packages/ui/src/components/ActionSettings/ActionSettings.module.css:7 (.body)
- scenario: Open the form in a 240px-wide embedded viewport. The dialog body alone insists on 280px, and the popover positioning can shift it but cannot shrink that fixed width. Some of the form extends outside the visible boundary instead of fitting the host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed inline size without a viewport cap
- confidence: likely

## Files read

packages/ui/src/components/ActionBar/ActionBar.stories.tsx
packages/ui/src/components/ActionBar/ActionBar.tsx
packages/ui/src/components/ActionBar/index.ts
packages/ui/src/components/ActionBar/reasonLabels.ts
packages/ui/src/components/ActionBar/useActionStates.ts
packages/ui/src/components/ActionButton/ActionButton.module.css
packages/ui/src/components/ActionButton/ActionButton.stories.tsx
packages/ui/src/components/ActionButton/ActionButton.tsx
packages/ui/src/components/ActionButton/controlForm.tsx
packages/ui/src/components/ActionButton/index.ts
packages/ui/src/components/ActionButton/usePreviewWhileNear.ts
packages/ui/src/components/ActionEdit/index.ts
packages/ui/src/components/ActionEdit/useActionEdit.ts
packages/ui/src/components/ActionSettings/ActionSettings.module.css
packages/ui/src/components/ActionSettings/ActionSettingsPopover.tsx
packages/ui/src/components/ActionSettings/index.ts
packages/ui/src/components/ActionSettings/useActionSettings.ts
packages/ui/src/components/Callout/Callout.module.css
packages/ui/src/components/Callout/Callout.stories.tsx
<!-- done: 10 findings, files read: 19 -->
