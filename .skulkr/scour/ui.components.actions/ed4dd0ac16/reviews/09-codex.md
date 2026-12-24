## Toolbar enabled state ignores the point and view supplied by action tunings
- where: packages/ui/src/components/ActionBar/itemEnabled.ts:23 (itemEnabledFor)
- scenario: Register a toolbar action with an enabled predicate like the right-half action in routing's trigger.test.ts and supply its positive world point through a registry tuning. The toolbar passes undefined as the predicate's point and disables the button. The registry's enabledFor resolves invokedParams first and permits the same invocation. A tuning supplying viewId can cause the same mismatch in the enabled predicate.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionBar/itemEnabled.ts, packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/index.ts
- size: function
- cause: duplicated enabled gate skips tuned invocation coordinates
- confidence: sure

## Pressing an already selected action temporarily removes its accent fill
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:40 (.action:active)
- scenario: Hold the mouse down on Grid in the Toggle story while Grid is on. The higher-specificity :active rule changes the background from the accent fill to a translucent neutral border color while the label keeps its on-accent foreground. The button should keep its selected styling until the action changes state.
- evidence: read
- severity: low
- size: line
- cause: active selector includes pressed toggles
- confidence: sure

## Changing the action under a hovered button leaves the previous action's preview visible
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear)
- scenario: Hover a toolbar action that previews on the canvas, then switch the active canvas using the keyboard while the mouse stays on the same shared toolbar button. The leaf supplies a callback for the currently active scope, but the hook only tracks whether any callback exists, so the old preview's cleanup is not called and the new scope gets no preview until the pointer leaves and returns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts, packages/ui/src/components/ActionButton/ActionButton.tsx, packages/ui/src/components/Prefs/useLeafAction.tsx
- size: design
- cause: preview lifetime has no semantic owner key
- confidence: likely

## Releasing a control after the dispatcher cancels its edit can run the action again
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:38 (useActionEdit)
- scenario: Start dragging WeaselDraw's Simplify tolerance control, then have the dispatcher end the ongoing action before releasing the control, for example with a tool switch that leaves the control mounted and the action eligible. The control-side edit still owns a draft. Its release calls edit.commit with params, and useOngoingAction drives those params by starting a new action when the old handle is inactive. The release can thus commit a new edit after the previous one was canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionEdit/useActionEdit.ts, packages/routing/src/interactions/actions/useOngoingAction.ts
- size: design
- cause: control edit lifetime is independent of dispatcher handle lifetime
- confidence: likely

## Long plain-text callout content requires horizontal scrolling
- where: packages/ui/src/components/Callout/Callout.module.css:293 (.body)
- scenario: Put a long URL or unbroken object identifier in a Callout's children as text. The popover caps width at 320px, and its body enables vertical overflow, which makes horizontal overflow auto as well. An identifier wider than the body is only readable by scrolling sideways. The title already wraps the same input with overflow-wrap anywhere, and body text should also fit the callout.
- evidence: read
- severity: low
- size: line
- cause: body lacks an emergency text wrap rule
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

<!-- done: 5 findings, files read: 20 -->
