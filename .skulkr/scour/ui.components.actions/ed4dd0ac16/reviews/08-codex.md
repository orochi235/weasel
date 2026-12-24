## A preview stays absent when the hovered button becomes enabled
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:30 (usePreviewWhileNear)
- scenario: Keep the pointer over an action disabled with a reason while its prerequisite becomes satisfied. The button has already recorded pointer entry, but installing the newly available preview only installs cleanup. The preview remains absent until the pointer leaves and reenters or focus arrives, even though the pointer is already over the enabled action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: availability changes never reconcile current proximity
- confidence: sure

## Touch contact starts a hover preview on the way to a tap
- where: packages/ui/src/components/ActionButton/ActionButton.tsx:115 (ActionButton)
- scenario: Tap an action with a canvas preview on a touchscreen. Pointer entry for touch contact starts the preview before activation, and click then removes it. A touch that turns into a scroll also starts it without any hover. Pointer-triggered preview should require hover-capable input, as the held-control tooltip already does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer entry treated as hover for touch
- confidence: sure

## Holding a pressed action replaces its accent background while retaining its accent foreground
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:41 (.action:active)
- scenario: In the Grid toggle story, hold the mouse down on the already selected button. The active selector is more specific than the pressed selector, so the accent fill becomes a translucent border color until release, while the icon still uses the foreground intended for accent fill. The selected button should retain its pressed styling throughout the press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active selector overrides selected fill
- confidence: sure

## Tuned world points and view IDs reach the registry gate but never reach the toolbar gate
- where: packages/ui/src/components/ActionBar/itemEnabled.ts:23 (itemEnabledFor)
- scenario: Take the world-point-sensitive immediate action in useActionStates.test.tsx and supply its point through action tuning instead of its item params. ActionsProvider.trigger resolves the tuning with invokedParams before calling the predicate, so it accepts the action. The toolbar passes undefined as the point and disables the button. A tuned view ID has the same problem for predicates that read their view argument.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: function
- cause: predicate coordinates extracted before tuning
- confidence: sure

## Replacing the action under a focused button leaves the old action's preview up
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear)
- scenario: Focus a reusable ActionButton for a previewable action, then change its label, onPress and preview to a different action while focus stays on the same button. The cleanup effect still sees offered=true, and the open preview still belongs to the previous action. Pressing now runs the new action after showing the old one. The previous preview should be retired when the target changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/ActionButton.tsx, packages/ui/src/components/Prefs/useLeafAction.tsx
- size: design
- cause: preview lifetime tracks presence only
- confidence: sure

## Callout body links force horizontal scrolling
- where: packages/ui/src/components/Callout/Callout.module.css:293 (.body)
- scenario: Pass an ordinary long unbroken URL in a callout's body. At the 320px panel max width the title can wrap the same string anywhere, but the body keeps the unbroken line and gets a horizontal scrollbar because overflow-y:auto also computes overflow-x to auto. A reader must scroll sideways to read the link instead of reading it across wrapped lines.
- evidence: read
- severity: low
- fix:
- size: line
- cause: body lacks long-token wrapping
- confidence: sure

## Files read

packages/ui/src/components/ActionBar/ActionBar.stories.tsx
packages/ui/src/components/ActionBar/ActionBar.tsx
packages/ui/src/components/ActionBar/index.ts
packages/ui/src/components/ActionBar/itemEnabled.ts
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

<!-- done: 6 findings, files read: 20 -->
