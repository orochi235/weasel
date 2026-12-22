## Hash route stays stale when the allowed routes or fallback change
- where: apps/shared/hashRoute.ts:12 (useHashRoute)
- scenario: A mounted route consumer rerenders with a new allowed list that removes the current route, or changes its fallback while on an unknown hash → the hook returns the previous route until another hashchange, even though the current hash and new inputs resolve differently.
- evidence: read
- severity: low
- size: function
- cause: route derived from props is cached in state and refreshed only on hashchange
- confidence: sure

## A slow retry can repeatedly reload a page with a missing chunk
- where: apps/shared/chunkReload.ts:37 (reloadOnce)
- scenario: A visitor opens a deployed page whose initial lazy chunk stays unavailable, with a slow or timing-out connection that takes at least 30 seconds from each reload to the next preload error → each failing startup rearms the reload and navigates away before the import's error handler can display the failure. The retry should give up when the reloaded page fails to start.
- evidence: read
- severity: medium
- size: design
- cause: elapsed time alone re-arms recovery during the same failed startup sequence
- confidence: sure

## The Draw prefs round trip can pass with an unusable toolbar layout
- where: apps/shared/prefsRoundTrip.ts:30 (otherPrefValue)
- scenario: The existing Draw round-trip test writes `{ probe: { hidden: true } }` to `ui.toolbars`. The Draw validator accepts any object there, so saving and reading back the same probe passes even though it lacks `ToolbarLayout`'s required `docks` and `floating` maps. The test should round-trip a changed layout the app can actually produce and consume.
- evidence: read
- severity: low
- fix: apps/draw/src/prefs.roundTrip.test.ts
- size: design
- cause: generic object probes discard each data leaf's schema
- confidence: sure

## The Draw recent-tool round trip uses a nonexistent tool
- where: apps/shared/prefsRoundTrip.ts:24 (otherPrefValue)
- scenario: The Draw test exercises `tools.lastTool` with `select-other`, manufactured from the default `select`. The validator accepts it as a string, allowing the persistence test to pass with a value the tool picker cannot produce. The test should exercise restoration data for a registered tool such as `rect`.
- evidence: read
- severity: low
- fix: apps/draw/src/prefs.roundTrip.test.ts
- size: design
- cause: registry-backed choices are treated as unrestricted strings
- confidence: sure

## A release with eight entries can miss all documented fallback highlights
- where: apps/shared/releases.ts:137 (summarize)
- scenario: A release with no picks has five ordinary changes and three fixes. The release guide says a release with at least eight entries shows the three highest-ranked entries outside Fixes and Internal, but the summary emits no highlights because only the five ordinary entries count towards the threshold.
- evidence: read
- severity: low
- size: line
- cause: the threshold counts eligible highlights while the release guide counts the entire release
- confidence: sure

## Files read
apps/shared/buildInfo.ts
apps/shared/chunkReload.ts
apps/shared/defaultFont.ts
apps/shared/hashRoute.ts
apps/shared/labs.ts
apps/shared/markdown.ts
apps/shared/packageDocs.ts
apps/shared/packageRoutes.ts
apps/shared/prefsRoundTrip.ts
apps/shared/reference.ts
apps/shared/releaseMajor.ts
apps/shared/releases.ts
<!-- done: 5 findings, files read: 12 -->
