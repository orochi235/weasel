## Custom disabled reasons can leave action state stale after a dep update

- where: packages/ui/src/components/ActionBar/useActionStates.ts:38 (useActionStates)
- scenario: Two disabled, non-toggle actions initially report reasons "locked,true/undefined/remote" and "offline". A dep update changes them to "locked" and "remote,true/undefined/offline". Both snapshots are identical, so subscribed chrome keeps the old reasons until another render. Each reason should update.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Unescaped delimiters in the external-store snapshot
- confidence: sure

## A preview disappears when either hover or focus ends while the other remains

- where: packages/ui/src/components/ActionButton/ActionButton.tsx:115 (ActionButton)
- scenario: Tab to a preview-enabled button, move the pointer over it and then off it. Pointer leave removes the preview even though keyboard focus remains. Likewise, tabbing away while the pointer remains over it removes the preview. The preview should stay until neither condition holds or the button is pressed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts
- size: function
- cause: Hover and focus share an unconditional teardown handler
- confidence: sure

## ActionButton drops React callback-ref cleanup

- where: packages/ui/src/components/ActionButton/ActionButton.tsx:94 (ActionButton)
- scenario: Pass a ref callback that observes the attached button with a ResizeObserver and returns a cleanup that disconnects it. On detach or unmount React invokes the wrapper, but the cleanup returned by the caller was discarded by assignRef. The observer stays connected.
- evidence: read
- severity: medium
- fix: packages/react/src/assignRef.ts
- size: function
- cause: Callback refs are forwarded without forwarding their cleanup
- confidence: sure

## An unavailable action still appears to accept edits

- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)
- scenario: Render a slider wired to this hook outside an ActionsProvider, or while its action rejects the edit. Drag from 5 to 9. The hook returns 9 as shown even though no action opened, then falls back to 5 on release. The documented no-op should leave the control at 5 throughout.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/useOngoingAction.ts
- size: function
- cause: Draft updates unconditionally before action acceptance
- confidence: sure

## A fresh non-plain settings value makes the external-store snapshot unstable

- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:34 (useActionSettings)
- scenario: A settings reader for a custom field derives a Date from a numeric dep on each read. With the dep unchanged, each Date represents the same instant, but deepEqual treats distinct Date instances as unequal. React sees a new snapshot on each check and can rerender until maximum update depth is exceeded. A stable dep value should give React a stable snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: The snapshot cache relies on identity for non-plain field values
- confidence: sure

## Editing a nested setting drops sibling parameters supplied by the variant

- where: packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings)
- scenario: A variant supplies { stroke: { cap: "round", width: 2 } }. Change stroke.width to 3 with the default settings mapper. The invocation receives { stroke: { width: 3 } }, so a command that reads the cap as well loses the variant's round cap. Only the edited field should replace the variant data on this path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Shallow merging of a nested field patch
- confidence: sure

## Long unbroken callout titles overflow the header

- where: packages/ui/src/components/Callout/Callout.module.css:261 (.title)
- scenario: Use a long URL or generated identifier as the title of a dismissible callout. The title flex item keeps its min-content width because it has no wrapping rule for long tokens. The popover is capped at 320px, so the title overflows and pushes the close button beyond the edge. The title should wrap or truncate within the available space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Unbreakable text sets the title flex item's automatic minimum size
- confidence: sure

## Action state omits the world point that the trigger passes to enabled

- where: packages/ui/src/components/ActionBar/useActionStates.ts:33 (useActionStates)
- scenario: Give a variant params.world and an enabled predicate that requires a point inside an editable area. ActionBar disables the entry because the hook passes undefined for the point, while directly triggering the same variant passes params.world and can succeed. The button and trigger should evaluate the same point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The state reader omits the trigger's point extraction
- confidence: sure

## ActionBar documentation misstates its keyboard behavior

- where: packages/ui/src/components/ActionBar/ActionBar.tsx:59 (ActionBar)
- scenario: Tab to a button in a populated horizontal ActionBar and press Right Arrow. Focus moves through BarLine's roving tabindex, contrary to the component documentation. The same comment promises a keybinding still fires an action whose enabled predicate refuses it, but action invocation checks enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Component comments describe earlier toolbar and registry behavior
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

<!-- done: 9 findings, files read: 19 -->
