---
"@weasel-js/editing": minor
---

Hold O and turn the wheel to scrub the selection's fill and stroke opacity, with `useOpacityScrubTool`.

`useOpacityScrubTool({ scene, selection, hotkey? })` returns `{ tool, percent }`: a spring-loaded tool to pass in
`<SceneCanvas tools>`, and the opacity a hold is scrubbing to, as a whole percent, for a readout. Every node scales
by one ratio, Shift steps finer, a run of turns is one undo entry, and locked nodes are left alone.

<!-- entry: rank=5 new api -->
