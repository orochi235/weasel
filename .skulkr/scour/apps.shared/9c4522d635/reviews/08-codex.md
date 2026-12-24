## A malformed version query sends readers to the wrong release history

- where: apps/shared/releaseMajor.ts:6 (majorOf)
- scenario: Open the current Releases page with a truncated copied query such as `?v=1.`. `majorOf` reports major 1, so `releasesRouteFor` switches to Older Releases even though the query names no version and should leave the current page selected.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: only the numeric prefix is validated
- confidence: sure

## The package router accepts nonexistent pages under the Demos tab

- where: apps/shared/packageRoutes.ts:31 (parsePackageRoute)
- scenario: Open a stale or mistyped `#pkg/geom/demos/booleans` bookmark. The parser accepts the URL and the package page renders the geom Demos index while ignoring `booleans`. Only the Demos index is an address in the route grammar, so the parser should reject the extra path as it does under Overview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only Overview checks for a path suffix
- confidence: sure

## A hash change during mounting can leave the lab on the previous page

- where: apps/shared/hashRoute.ts:11 (useHashRoute)
- scenario: In the UI lab, a fragment navigation from `#/badge-shapes` to `#/badge-octants` can land after React reads the initial location but before the passive effect in `useWindowEvent` subscribes. The event is missed and the lab stays on Badge Shapes until another hash change. The subscription needs to reconcile the current hash when it attaches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial snapshot and subscription have no reconciliation
- confidence: likely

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
<!-- done: 3 findings, files read: 12 -->
