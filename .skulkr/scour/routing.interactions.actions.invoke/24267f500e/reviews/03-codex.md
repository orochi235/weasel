## A repeated params source loses its later tuning priority
- where: packages/routing/src/interactions/actions/tuning.ts:70 (wrapInvoker)
- scenario: Register three tunings for one command, with the first and third sharing the same params object `{ axis: 'x' }` and the middle supplying `{ axis: 'y' }`. Registry `paramsOf` returns x, while triggering runs with y because the third wrapper is skipped. `wrapParams` makes the same mistake for enabled, active, preview and cursor callbacks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deduplication by params identity across precedence layers
- confidence: sure

## Rebinding a role can loosen an explicit platform-modifier ban
- where: packages/routing/src/interactions/actions/modifierRoles.ts:58 (withRoleMods)
- scenario: A drag binding allows Shift and explicitly sets `mod: false`. Rebind the Shift role to `mod`. The helper adds optional Ctrl and Meta because neither physical field is present. The matcher folds the explicit platform ban together with the new optional physical key and takes optional, so Ctrl starts the drag on Windows or Cmd starts it on macOS despite the explicit ban.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: widening checks physical fields without folding mod
- confidence: sure

## Last operation can replace sibling values inside parameter groups
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: A tuned gesture has `grid: { columns: 8, rows: 6 }` and its handle reports `grid: { columns: 10 }` as what the edit supplied. The final shallow spread drops rows, so the panel displays its schema default for rows and changing columns replays with that default instead of 6.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shallow merge of grouped parameters
- confidence: sure

## A tuned form loses controls whose groups share a name
- where: packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)
- scenario: An action declares `grid.rows` and its tool tuning declares `grid.columns`. The merge replaces the tuning's whole grid group with the action's group, so the last-operation panel has no columns control and sends no columns value to the tuning's keeper, even though their leaf paths are distinct.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group replacement at the top-level key
- confidence: sure

## Redo resurrects the superseded edit after a no-op adjustment
- where: packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)
- scenario: Widen by 3, adjust the last operation to 0, then invoke Redo. The adjustment first undoes the original entry and the zero-width change commits nothing, leaving the +3 entry on the redo stack. Redo applies the discarded +3 even though the panel successfully replaced it with a no-op.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts, packages/history/src/history.ts
- size: design
- cause: successful empty rerun leaves the superseded history entry available
- confidence: sure

## A last-operation panel survives suspension of its journal
- where: packages/routing/src/interactions/actions/lastOperation.ts:338 (LastOperationKeeper.hold)
- scenario: Run a parameterized action in an open journal, then suspend the journal while the scope remains mounted. Suspension changes the journal's lifecycle but emits no history step. The panel keeps displaying an adjustable operation even though its first adjustment only dismisses it and returns false because the active edit stack changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observes stack entries without observing journal lifecycle
- confidence: sure

## An empty nested yoke can intercept ancestor lookups
- where: packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)
- scenario: Mount a canvas and a newer outer yoke at the root. Put another yoke beneath the outer yoke and give neither yoke a member canvas. A root toolbar lookup descends into the outer yoke because it has a child, then stops there because the inner yoke is empty. It should skip the empty yoke branch and reach the mounted canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emptiness checks immediate children instead of canvas descendants
- confidence: sure

## UI replay can retain parameters from the control's first input
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: A UI edit starts with `{ amount: 2, snap: true }` and the control updates it with `{ amount: 3 }`. An action that replaces its parameters on update commits at amount 3 with snap omitted and defaults snap off. The keeper overlays the update on the original options, so its panel says snap is on and replay of an amount change turns snap back on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original UI parameters merged back into replacement updates
- confidence: sure

## Adjusting a routed gesture loses its original view during the enabled check
- where: packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing)
- scenario: An adjustable drag is enabled only when its `viewId` is the detail pane. It runs and opens the panel from that pane. Adjusting a parameter calls the host's programmatic admission check with params alone, so the predicate receives no view and rejects the replay despite the gesture having run in the allowed view.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: replay gate discards the original routing context
- confidence: sure

## A UI control keeps driving the old registry after its provider changes
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:61 (useOngoingAction)
- scenario: Keep a slider mounted as a surrounding `Yoke` switches from one live yoke value to another. If the old yoke still has a live edit for the same action id, slider input continues to update that old edit because reuse checks only the action id and control liveness. New input should reach the new registry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ongoing control ownership omits registry identity
- confidence: sure

## A cyclic object in shortcut parameters crashes command registration
- where: packages/routing/src/interactions/actions/useCommand.ts:130 (live)
- scenario: Bind a command to a key and pass an in-memory object with a parent-child back reference through `opts.params`. The initial render recursively copies the binding through that cycle until it raises a stack overflow. The binding should be able to forward that object to the command. The content comparator has the same unbounded recursion on later renders with cyclic values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive traversal of binding payloads without cycle detection
- confidence: sure

## A tuning keeper exception leaves the last-operation panel stale after committing
- where: packages/routing/src/interactions/actions/lastOperation.ts:240 (LastOperationKeeper.adjust)
- scenario: A user adjusts a parameter while a tuning's `keep` callback writes to a persistence adapter that throws. The scene and undo entry have already changed and the keeper has replaced its snapshot, but the exception skips listener notification and escapes to the control. The panel can keep showing the old value after the new one has been committed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: persistence callback runs between committed state and subscriber notification
- confidence: sure

## Files read

packages/routing/src/interactions/actions/invoker.ts
packages/routing/src/interactions/actions/keyOrder.ts
packages/routing/src/interactions/actions/lastOperation.ts
packages/routing/src/interactions/actions/modifierRoles.ts
packages/routing/src/interactions/actions/overlay.ts
packages/routing/src/interactions/actions/refusal.ts
packages/routing/src/interactions/actions/registry.ts
packages/routing/src/interactions/actions/scopeNode.ts
packages/routing/src/interactions/actions/showPreview.ts
packages/routing/src/interactions/actions/toolOffhand.ts
packages/routing/src/interactions/actions/tunedForm.ts
packages/routing/src/interactions/actions/tuning.ts
packages/routing/src/interactions/actions/useCommand.ts
packages/routing/src/interactions/actions/useLastOperation.ts
packages/routing/src/interactions/actions/useOngoingAction.ts

<!-- done: 12 findings, files read: 15 -->
