## Action settings read from a different canvas than they edit
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:33 (fresh)
- scenario: A workspace toolbar opens settings for an action whose reader uses canvas selection. The form reads the toolbar's nearest dep registry, or undefined above a canvas dep provider, while changing a field goes through the actions registry and edits the active canvas. After switching between canvases with different selections, the form should show the selection it will edit.
- evidence: read
- severity: medium
- size: function
- cause: settings reads bypass the active action scope and its registry subscription
- confidence: sure

## Enabling a hovered action leaves its preview absent
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:30 (usePreviewWhileNear)
- scenario: Hover a disabled toolbar action that has a reason and a preview, then enable it via a selection change without moving the pointer. The reachable button has already recorded pointer entry, but starting to offer a preview only installs cleanup. The preview should appear while the pointer is still over the now-enabled button.
- evidence: read
- severity: medium
- size: function
- cause: offering a preview does not reconcile the recorded hover and focus
- confidence: sure

## A long action label can overflow its settings row
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:70 (.row)
- scenario: Render a localized action with a multiword label wider than the settings panel. The full-width row inherits nowrap from .action and puts the entire label on one line, so the text spills past the row or is clipped by the enclosing panel. The words should remain readable within the available width.
- evidence: read
- severity: low
- size: function
- cause: unbounded nowrap label in a width-constrained row
- confidence: sure

## Button state ignores the invocation point provided by an action tuning
- where: packages/ui/src/components/ActionBar/itemEnabled.ts:24 (itemEnabledFor)
- scenario: Register a point-dependent immediate action and supply its default world point through an action tuning. Render its ordinary toolbar entry without variant params. The button asks enabled with no point and can disable itself, while the registry's enabledFor derives the tuned point through invokedParams and accepts the same trigger.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: function
- cause: UI computes the invocation facts from raw item params
- confidence: sure

## A plain toolbar button accepts an ongoing action but cannot run it
- where: packages/ui/src/components/ActionBar/ActionBar.tsx:67 (ActionBar)
- scenario: Register an ongoing action with a group, an enabled predicate that passes, and no settings form. ActionBar expands it into a normal enabled button. The leaf presses via registry.trigger, which rejects every ongoing invoker, so activating the button never starts it. The surface should offer an invocation it can perform or withhold the button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/useLeafAction.tsx
- size: design
- cause: generic action entries are routed through an immediate-only press path
- confidence: sure

## Localized callout footer buttons can extend past the callout
- where: packages/ui/src/components/Callout/Callout.module.css:300 (.footer)
- scenario: Use the modal story's two footer buttons with localized labels or narrow viewport space. The popover is capped at 320px and the footer is a single flex line, so buttons whose combined minimum widths plus the gap and padding exceed the room overflow the callout. The footer should reflow so both choices remain within it.
- evidence: read
- severity: low
- size: line
- cause: footer has no flex wrapping at constrained widths
- confidence: likely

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
