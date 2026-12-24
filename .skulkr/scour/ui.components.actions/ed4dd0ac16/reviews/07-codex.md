## Action state ignores the tuned world point and view used by trigger
- where: packages/ui/src/components/ActionBar/itemEnabled.ts:25 (itemEnabledFor)
- scenario: An immediate action that drops a pin has a tuning supplying its default world point and an enabled predicate that requires a point. An item with no explicit world point is marked disabled because its predicate sees undefined. The same params passed to the registry's trigger pass the gate because scopeOperationHost.enabledFor reads world and viewId from invokedParams.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: design
- cause: duplicated activation gate omits tuning resolution
- confidence: sure

## An enabled button does not resume preview while it remains hovered
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:30 (usePreviewWhileNear)
- scenario: Hover an action that previews its result, then change selection with the keyboard so the action disables and re-enables while the pointer stays over it. Disabling cleans up the preview, but re-enabling only installs cleanup and does not show it again until a fresh arrival. The hovered, enabled button should show its preview.
- evidence: read
- severity: low
- size: function
- cause: availability effect handles cleanup only
- confidence: sure

## A live preview can survive a change to what the button does
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear)
- scenario: Keep a shared toolbar's previewing button hovered while activating another canvas scope with the same action id. The button remains mounted and still offers a preview, so the first canvas's preview remains installed even though pressing now targets the second canvas. The old preview should be removed and the hovered button should preview the current target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/ActionButton.tsx, packages/ui/src/components/Prefs/useLeafAction.tsx
- size: design
- cause: preview lifetime keyed solely on callback presence
- confidence: likely

## Replacing the registry commits an in-progress control edit
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)
- scenario: A persistent slider is previewing an ongoing action while its enclosing actions provider supplies a different registry with the same action id. The control edit's owner is still the id, so it never cancels. useOngoingAction commits the old registry's edit on source change, and the next movement can start an edit in the replacement registry. The old preview should cancel and the remainder of the drag should be ignored.
- evidence: read
- severity: medium
- size: function
- cause: edit ownership omits registry identity
- confidence: sure

## Releasing a slider after Escape can reapply the canceled action
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)
- scenario: Drag a slider backed by an ongoing action and cancel that action through the dispatcher's Escape path while the slider still owns the pointer. When the slider reports its final value on release, its local edit remains open and calls edit.commit(value). useOngoingAction.commit drives the value, and drive opens a new action when the old handle is inactive. Releasing the same drag should leave the action canceled.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/useOngoingAction.ts
- size: design
- cause: local edit lifetime outlives its action handle
- confidence: likely

## Settings can miss dependency updates between render and commit
- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:42 (useActionSettings)
- scenario: An already-mounted form and a sibling useDepSource contributor rerender together when the contributor's props change. The form reads the old source during render, then useDepSource's useLatest publishes the new source at commit without re-registering or notifying listeners. The stable subscription does not re-run its initial catch-up, and its snapshot only returns the old version. The form can keep showing the previous value until an unrelated render or registry notification.
- evidence: read
- severity: low
- size: function
- cause: snapshot version depends on subscription notifications
- confidence: sure

## Settings triggers lose the action button's full-width row layout
- where: packages/ui/src/components/ActionSettings/ActionSettings.module.css:1 (.trigger)
- scenario: Render the same action leaf in a property panel before and after adding settings. The ordinary row button fills the panel row via its 100% inline size. The settings version puts the same button inside a shrink-to-fit inline-flex span, so the width resolves against the trigger wrapper instead of spanning the property row. The rest of the row becomes dead space.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ActionSettings/ActionSettingsPopover.tsx
- size: function
- cause: trigger wrapper does not follow the button's form
- confidence: sure

## Callout footer buttons can overflow the dialog in narrow layouts
- where: packages/ui/src/components/Callout/Callout.module.css:300 (.footer)
- scenario: Use the Modal story's two footer buttons with ordinary localized labels whose combined widths plus the gap exceed the available width. The footer lays out one unwrappable end-aligned flex line, so the leading button can extend outside the callout. The body scroll area cannot recover footer controls, which should stay within the dialog.
- evidence: read
- severity: low
- size: line
- cause: footer has no wrapping at the available width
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

<!-- done: 8 findings, files read: 20 -->
