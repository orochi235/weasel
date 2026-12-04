---
'@weasel-js/modes': minor
---

`@weasel-js/modes/react` has `useModeMachine(scene, opts)`, a mode machine wired to a scene for a component's life, and `useModeId(machine)`.

`useModeMachine` makes the machine on the scene's history, sends the scene's edits to the open mode's journal while mounted, opens in `initial` when given, and leaves the open mode, keeping its edits, on unmount. `useModeId` re-renders on each mode change.

<!-- entry: api -->
