## Leaving a focused button clears its preview
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:114 (ActionButton)
- scenario: Tab to a button with a preview, move the pointer onto it, then move the pointer away without changing focus. Pointer leave tears down the preview even though the button still has focus. Blurring while the pointer stays over the button has the same problem in reverse.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts
- size: function
- cause: hover and focus share a stop callback without tracking which is still present
- confidence: sure

## Custom disabled reasons can collide in the action-state snapshot
- where: packages/ui/src/components/ActionBar/useActionStates.ts:39 (useActionStates)
- scenario: Two inactive-state items return disabled reasons "A" and "B,true/undefined/C". A dependency update changes them to "A,true/undefined/B" and "C" with all other state unchanged. Both snapshots serialize to the same string, so the dependency notification leaves both old reasons on screen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unescaped delimiters in snapshot keys
- confidence: sure

## Toolbar can disable an action that the registry accepts
- where: packages/ui/src/components/ActionBar/useActionStates.ts:33 (useActionStates)
- scenario: An action variant supplies a world point and is enabled only at points inside a region. Registry trigger and preview read the point from the variant params, but the toolbar passes undefined as the point and disables the same entry.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: chrome omits the world point from the enabled check
- confidence: sure

## Provider-only toolbars can misread an enabled predicate
- where: packages/ui/src/components/ActionBar/useActionStates.ts:30 (useActionStates)
- scenario: Mount an ActionsProvider without a DepRegistryProvider and register a standalone action whose predicate returns true for an empty deps object and returns 'Not applicable' for undefined. The toolbar supplies undefined and disables the entry. Registry trigger supplies an empty object, so the same entry runs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: different fallback deps for reflection and invocation
- confidence: sure

## ActionBar promises keybindings still fire when their enabled predicate fails
- where: packages/ui/src/components/ActionBar/ActionBar.tsx:59 (ActionBar)
- scenario: Bind Delete to an action requiring a selection, then clear the selection. The button is disabled and the dispatcher also rejects the Delete binding through the enabled gate, contrary to the component's documentation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale keyboard dispatch documentation
- confidence: sure

## Hover washes out a pressed action's accent background
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:34 (action)
- scenario: Hover the active Grid toggle in the Toggle story. The hover background wins over the pressed background while the text or icon keeps its on-accent color. The held appearance disappears and the foreground can become hard to see against the neutral hover background.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hover and pointer-active selectors outrank the pressed selector
- confidence: sure

## Switching action IDs leaves the previous action's draft on the control
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:33 (useActionEdit)
- scenario: Drive action A from a value of 5 to a preview of 8, then reuse the mounted control for action B whose value is also 5. useOngoingAction commits the old run on the ID change, but the draft still matches the underlying value and shows 8 for B until another edit or value change.
- evidence: read
- severity: medium
- fix: packages/ui/src/useEditDraft.ts
- size: function
- cause: draft lifetime is tied to the value but lacks action identity
- confidence: sure

## Tall settings forms can put fields beyond the scrollable viewport
- where: packages/ui/src/components/ActionSettings/ActionSettings.module.css:6 (body)
- scenario: On a short viewport, open action settings with enough ordinary fields to exceed the available overlay height. Popover limits its own height for placement, but the fixed-width dialog grows to fit the fields with no inherited height cap or internal scroller, so lower fields can extend beyond the viewport.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: settings dialog lacks a scrollable height constraint
- confidence: likely

## Callout grade overrides an explicit tint on the frame and title
- where: packages/ui/src/components/Callout/Callout.module.css:184 (popover)
- scenario: Give a callout a blue tint and danger grade. Its fill uses blue but the border, arrow stroke and title use the danger grade, even though the appearance contract gives an explicit tint precedence over grade.
- evidence: read
- severity: low
- fix: packages/ui/scripts/stanceCss.ts
- size: function
- cause: generated border and title slots omit the explicit tint fallback
- confidence: sure

## The callout arrow keeps its outline when the stance removes the border
- where: packages/ui/src/components/Callout/Callout.module.css:228 (arrow)
- scenario: Set a theme's clarify border width to 0px and open a clarify callout. The frame has no border, but the arrow still has a one-pixel stroke. A thick frame likewise leaves a thin arrow outline at the join.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arrow stroke width is hard-coded independently of stance border width
- confidence: sure

## Callback ref cleanup is lost by ActionButton
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:94 (ActionButton)
- scenario: Pass a React 19 callback ref that attaches a listener or observer and returns its disposer. After the button unmounts or the ref changes, the disposer never runs because the wrapper calls assignRef and discards the callback's return value. Receiving null does not clean up effects created by a ref that uses the cleanup-return contract.
- evidence: read
- severity: medium
- fix: packages/react/src/assignRef.ts
- size: function
- cause: ref composition ignores cleanup returned by callback refs
- confidence: sure

## Shared toolbar settings can show values from a different scope than the one they edit
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:25 (useActionSettings)
- scenario: Put a shared settings toolbar in a Yoke above two canvas input scopes with different selected stroke widths. The registry lists and triggers actions through the active child scope, but settings reads the toolbar's own nearest dep registry, which lacks the child's selection or has a different one. Switching canvases can therefore leave the form showing a default or the wrong width while changing the active selection. The same mismatch affects enabled and pressed state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionBar/useActionStates.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: settings and button state use React context deps while invocation uses the registry's active scope
- confidence: sure

## Fresh nonplain settings values destabilize the external store snapshot
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:34 (useActionSettings)
- scenario: A custom settings surface reads a date field using `new Date(timestamp)` on every read. The timestamp and mixed fields stay stable, but deepEqual compares Dates by identity and the hook returns a fresh snapshot on every React store check. React keeps scheduling updates and can hit its maximum update depth.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot equality assumes values are structurally comparable by deepEqual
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

<!-- done: 13 findings, files read: 19 -->
