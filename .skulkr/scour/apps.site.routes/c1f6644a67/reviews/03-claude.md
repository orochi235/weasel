# Findings: apps.site_3

No defects found. Checked: `routeOf`/`releasesRouteFor`/`goFront` against their caller `readHash` in
`WeaselDemos.tsx` (the `#__demos` alias is handled before `routeOf`; `isOlderRelease` rejects unparsable
versions); `useVisiblePoll` against `useVisibleRaf` (latest callback is read through `useLatest`, `request`
returns void, the loop is gated while hidden); `packageIcon`'s own-key lookup (covered by
`releaseIcons.test.ts`, which also pins the packages still waiting on a glyph). I also spot-checked
specific figures in registry descriptions against the demos: clock 3 s pass, trial clock 4 s, move-snap
250 ms / 30 px, pose-blend 900 ms, timeline frames 12 fps, audio voice limit 8 and 50 one-shots, shader
`u_ripples[8]`, scrolling grid 3 × 2, draw-on five edges, quadtree depth 5, transform 20-unit grid, swap
`swapOnDrop: 'dwell'`. All of them match the code.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
