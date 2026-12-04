---
'@weasel-js/modes': minor
---

`@weasel-js/modes/react` has `useModeMachine(scene, opts)`, a mode machine wired to a scene for a component's life, and `useModeId(machine)`.

`useModeMachine` makes the machine on the scene's history, open in `initial` from the first render. While mounted it records each mode's edits and sends the scene's edits to the open journal; unmounting closes that journal, keeping its edits. `useModeId` re-renders on each mode change.

<!-- entry: api -->
