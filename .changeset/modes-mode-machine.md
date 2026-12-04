---
'@weasel-js/modes': minor
---

`createModeMachine` runs a mode registry with undo, each mode's edits committed, canceled or discarded as one history step.

A strict mode keeps a journal until it commits or cancels. A soft mode keeps one too, or with `journalSoftModes: () => false` records each edit straight onto the history, and `discardMode` takes them back. `enterModeOn(machine, modeId, targetId)` moves the machine onto a target from whatever soft mode it is in, and `canEnterModeOn` says whether that would change anything. A machine made with `detached: true` touches no history until `attach()`, and `detach()` stops recording while keeping the mode.

```ts
const machine = createModeMachine({ modes: DEFAULT_MODES, history: scene.history });
scene.setActiveJournalAccessor(() => machine.getActiveJournal());
machine.enterMode('path-edit', { targetId: id });
```

<!-- entry: new api -->
