## TrialClockDemo keeps its own play direction beside labkit's transport, so the two disagree and the demo drops the transport's speed
- where: apps/site/demos/TrialClockDemo.tsx:17 (Controls)
- scenario: The demo holds the direction in React state (`useState<1 | -1>`) and resumes by setting `clock.rate = direction`, so the rate is always ±1. labkit already keeps the speed and direction a pause returns to, in `transportControl`'s `held` state (`packages/labkit/src/clock/transportControl.ts:61-120`, exposed as `useTransportControl`), and the lab's transport keys and presented transport drive the same clock through it. If a viewer reverses or changes speed through the lab's transport (keys, presentation controls), the demo's "Reverse/Forward" label still shows its own stale direction. The demo's Play then resumes at ±1, which throws away the chosen speed and possibly the direction. If a viewer reverses through the demo instead, the lab transport's `held.backward` never learns it, so its next play goes forward. Because both read and write one clock, they should share one source for its direction and speed. As a reference implementation, the demo also hand-rolls what `useTransportControl` provides (`play`/`pause`/`setBackward`/`backward`).
- evidence: read
- severity: medium
- fix: apps/site/demos/TrialClockDemo.tsx
- size: function
- cause: second copy of transport state beside labkit's
- confidence: likely

## Files read
apps/site/demos/TiledSurfaceDemo.tsx
apps/site/demos/TimelineDemo.tsx
apps/site/demos/TimelineFramesDemo.tsx
apps/site/demos/ToolReflectionDemo.module.css
apps/site/demos/ToolReflectionDemo.tsx
apps/site/demos/TransformDemo.tsx
apps/site/demos/TrialClockDemo.module.css
apps/site/demos/TrialClockDemo.tsx
apps/site/demos/TugLabDemo.tsx
apps/site/demos/TweenLabDemo.tsx
apps/site/demos/UiInputDemo.module.css
apps/site/demos/UiInputDemo.tsx
apps/site/demos/UiLogicDemo.module.css
apps/site/demos/UiLogicDemo.tsx
apps/site/demos/VertexColorAnimationDemo.tsx

<!-- done: 1 findings, files read: 15 -->
