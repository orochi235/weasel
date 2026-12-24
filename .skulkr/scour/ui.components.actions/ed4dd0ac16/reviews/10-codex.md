## Tuned action buttons can disagree with the trigger about whether they are enabled
- where: packages/ui/src/components/ActionBar/itemEnabled.ts:23 (itemEnabledFor)
- scenario: Tune an action with a default world point and display its ordinary toolbar entry without explicit params. An enabled predicate requiring that point receives undefined as its world argument in the toolbar and disables the button. The registry trigger resolves the tuning before taking the world argument and accepts the same action. A default view ID has the same discrepancy for enabled predicates reading the view argument.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/index.ts
- size: function
- cause: chrome reads the point and view before resolving action tunings
- confidence: sure

## The pressed background disappears while an active action is clicked
- where: packages/ui/src/components/ActionButton/ActionButton.module.css:40 (.action:active)
- scenario: Hold the mouse button down on an already active toggle such as Grid in the Toggle story. The more specific :active rule replaces the accent background with the neutral border mix until mouseup, while the foreground still uses the on-accent color. The pressed state should keep its accent fill while the toggle remains on.
- evidence: read
- severity: low
- size: line
- cause: transient active selector also matches pressed toggles
- confidence: sure

## A preview stays hidden when a focused action becomes enabled
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear)
- scenario: Tab to an action disabled with a reason so it can receive focus. Make its predicate pass without moving focus, such as by changing the selection through another input. The hook recorded focus while disabled, but its effect only installs cleanup when preview becomes available. The focused button shows no preview until another focus or pointer entry event.
- evidence: read
- severity: medium
- size: function
- cause: preview availability changes only register teardown
- confidence: sure

## A drag whose preview was refused can run on release
- where: packages/ui/src/components/ActionEdit/useActionEdit.ts:43 (useActionEdit)
- scenario: Connect an action-driven slider using the documented preview and commit callbacks. Have its action refuse a preview value, then become eligible before the control delivers onChange, with no accepted onInput in between. The refused preview leaves no entry in the nested edit map. onChange opens a new edit and edit.commit(params) runs the action anyway. The refused edit should leave the value alone, while a genuine commit-only control can still start an edit.
- evidence: read
- severity: medium
- size: function
- cause: refused preview and commit-only input share the same empty edit state
- confidence: likely

## A near button can keep showing the preview for its previous action
- where: packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear)
- scenario: Reuse a focused ActionButton for a contextual action, changing its label, onPress and preview together while it retains focus. With both actions providing previews, the effect dependency stays true and show refuses to replace the current handle. The old action's preview stays visible while a click runs the new action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionButton/ActionButton.tsx
- size: design
- cause: preview cleanup tracks presence without tracking the preview target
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
