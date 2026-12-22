## A hash change during mount can leave the lab on the previous page
- where: apps/shared/hashRoute.ts:12 (useHashRoute)
- scenario: Open the badge lab and change the fragment to #/badge-shapes between the first render's location read and installation of the passive-effect listener, with hashchange delivered before that listener is installed. The lab keeps rendering the initial composer despite the new fragment until another hashchange arrives. Reading the current fragment when subscribing would bring the page in sync.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot read before subscription without a follow-up read
- confidence: sure

## Release links with invalid version text can switch history pages
- where: apps/shared/releaseMajor.ts:7 (majorOf)
- scenario: Open the current Releases page with ?v=1.foo. majorOf returns 1 because only the numeric prefix is checked, so releasesRouteFor switches to Older Releases despite the invalid version. The current page should stay selected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: version parser accepts a numeric prefix as a whole version
- confidence: sure

## The demos tab accepts nonexistent child addresses
- where: apps/shared/packageRoutes.ts:34 (parsePackageRoute)
- scenario: Follow #pkg/geom/demos/paths, for example after changing the tab segment of a guide link by hand. The parser accepts it as a package page with rest paths, and the demos view renders the same list as #pkg/geom/demos. The route grammar only defines a bare demos tab, so the extra path should be rejected as it is under overview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: extra segments rejected only under overview
- confidence: sure

## The Draw preference round trip writes an invalid toolbar layout
- where: apps/shared/prefsRoundTrip.ts:30 (otherPrefValue)
- scenario: Draw's round-trip test reaches the toolbar layout leaf, whose default has docks and floating records. The generic object probe replaces it with { probe: { hidden: true } }. Draw's object-shape repair accepts it and the equality check passes, even though ToolbarDock reads layout.floating and can throw when it enumerates that missing record. The probe should use a nondefault layout the app can actually read.
- evidence: read
- severity: low
- fix: apps/draw/src/prefs.roundTrip.test.ts
- size: design
- cause: generic data probe ignores the leaf's value schema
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

<!-- done: 4 findings, files read: 12 -->
