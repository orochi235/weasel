## Action state snapshots can hide changes to disabled reasons
- where: packages/ui/src/components/ActionBar/useActionStates.ts:38 (useActionStates)
- scenario: A dep update changes two disabled items' reasons from ["A,true/undefined/B", "C"] to ["A", "B,true/undefined/C"], with both active values undefined. Their comma-joined snapshots are identical, so subscribers keep showing the old reasons until another render. An absent reason and an empty reason also share a key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ambiguous snapshot serialization
- confidence: sure

## Pointer leave and blur each remove a preview while the other trigger is still active
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:115 (ActionButton)
- scenario: Tab onto a preview button, move the pointer over it, and then move the pointer away while leaving keyboard focus on the button. Pointer leave removes the preview even though the focus condition still holds. Moving focus away while continuing to hover causes the same failure.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts
- size: function
- cause: hover and focus share one unconditional stop
- confidence: sure

## Refused or unavailable actions still show the uncommitted edit value
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)
- scenario: Use the hook with a slider when its ongoing action is disabled or absent. Dragging changes shown on each input even though the action never starts and the underlying value remains unchanged. The slider snaps back on commit. The hook documents that the callbacks do nothing when no action is reachable.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/useOngoingAction.ts
- size: design
- cause: draft updated without action acceptance
- confidence: sure

## Hovering a pressed action replaces its accent background with the border color
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:34
- scenario: Hover a bar toggle with active=true, as in the Grid story. The hover selector includes a pseudo-class and a specificity contribution from :not(), so it wins over the later aria-pressed selector. The button loses its accent fill while keeping its text-on-accent color, so the pointer can obscure the visual indication that the toggle is on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hover selector outranks pressed selector
- confidence: sure

## Palette action buttons silently drop their hover grade
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:52
- scenario: Render a palette action with grade="danger". ActionButton puts the grade on the button, but palette buttons use the tool class and the graded hover rule only matches the action class. Hovering the button shows ordinary foreground even though the grade prop promises its color on hover.
- evidence: read
- severity: low
- fix:
- size: line
- cause: grade styling excludes the palette form
- confidence: sure

## Switching actions can leave the old action's uncommitted value on screen
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:33 (useActionEdit)
- scenario: Begin editing an action whose starting value is 5 and preview 7, then switch the mounted control to another action whose current value is also 5. useOngoingAction ends the previous run on the ID change, but useEditDraft keeps showing 7 because its input value still equals 5. The new action should show its own value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft lifetime ignores action identity
- confidence: sure

## Settings changes do nothing for an ongoing action with a settings form
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings)
- scenario: Register an ongoing action with settings and change a field in its popover. The hook calculates the settings params and calls trigger, which immediately returns false for any invoker whose timing is ongoing. The control offers an edit but the action never runs. The Action type and settings contract allow this combination.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/action.ts
- size: design
- cause: settings invocation assumes immediate timing
- confidence: sure

## Fresh object-valued settings can cause an infinite render loop
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:34 (useActionSettings)
- scenario: Implement a settings read that derives a fresh Date from a stored timestamp for a custom preference renderer. Each read produces the same timestamp but deepEqual compares Dates by identity. getSnapshot returns a new object on every call even with no dep changes, so React's external-store consistency check keeps scheduling renders and can hit the update depth limit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot stability depends on identity of derived opaque values
- confidence: sure

## A grade still controls the border and title of a callout with an explicit tint
- where: packages/ui/src/components/Callout/Callout.module.css:186
- scenario: Open a danger callout with an explicit blue tint. The background and local accent use blue, but the title and border use the danger grade, and the arrow stroke inherits the same red border slot. The appearance conventions specify that the named tint wins the hue.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts
- size: line
- cause: grade border and title slots bypass tint precedence
- confidence: sure

## The callout arrow stays outlined when the stance removes the callout border
- where: packages/ui/src/components/Callout/Callout.module.css:232
- scenario: Open a clarify callout with the Weasel theme, which supplies a clarify border width of zero. The box is borderless but its arrow still paints a one-pixel outline, so the arrow appears detached from the border treatment. Wider themed borders also leave the arrow with an unmatched one-pixel stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arrow stroke width hardcoded separately from border width
- confidence: sure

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
