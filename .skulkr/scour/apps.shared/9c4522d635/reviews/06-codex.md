## A slow failure on the reloaded page can trigger an endless reload cycle
- where: apps/shared/chunkReload.ts:36 (reloadOnce)
- scenario: A persistent missing chunk fails on startup, the listener reloads, and a slow connection takes 31 seconds to reach the same failure on the new page → the guard permits another reload on every attempt instead of letting the second failure reach the error UI.
- evidence: read
- severity: medium
- fix: apps/site/PageBoundary.tsx
- size: design
- cause: expiry measures elapsed time across navigation instead of whether this failure has already been retried
- confidence: sure

## A suffix on a Demos URL is accepted and silently discarded
- where: apps/shared/packageRoutes.ts:34 (parsePackageRoute)
- scenario: Opening `#pkg/geom/demos/typo` produces a Demos route with `rest: 'typo'`. The site accepts the hash as a package page and renders the ordinary Demos tab. The documented grammar provides an address for the Demos tab itself, so the invalid address should be rejected like a suffix on Overview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: suffix validation checks Overview alone
- confidence: sure

## The Draw round-trip test uses an invalid toolbar layout
- where: apps/shared/prefsRoundTrip.ts:29 (otherPrefValue)
- scenario: Draw's existing round-trip test probes `ui.toolbars` with `{ probe: { hidden: true } }`. Draw's storage validator accepts any object for this leaf, so the test passes without ever storing a layout with `docks` and `floating`, such as the dock rows produced when the user moves a toolbar.
- evidence: read
- severity: low
- fix: apps/draw/src/prefs.roundTrip.test.ts
- size: function
- cause: the generic object probe ignores the leaf's value shape
- confidence: sure

## Malformed release versions can switch the history page
- where: apps/shared/releaseMajor.ts:7 (majorOf)
- scenario: Visiting `?v=1.19#__releases` with a truncated version link makes the site switch to Older Releases. The query names no release and should leave the page as it was. The parser accepts any string beginning with a number and a dot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: version parsing validates only the major prefix
- confidence: sure

## The documented fallback highlight threshold counts different entries from the site
- where: apps/shared/releases.ts:137 (summarize)
- scenario: A maintainer leaves a release with four New and four Fixes entries uncurated. The rule in docs/releasing.md promises three fallback highlights for a release with at least eight entries. The implementation and its tests require eight entries outside the quiet groups, so this release shows no highlights.
- evidence: read
- severity: low
- fix: docs/releasing.md
- size: line
- cause: the release guide omits the quiet-group exclusion from the threshold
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
