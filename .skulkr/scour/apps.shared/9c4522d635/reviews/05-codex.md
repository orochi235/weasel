## Invalid version text can switch the release-history page
- where: apps/shared/releaseMajor.ts:7 (majorOf)
- scenario: Open `?v=1.typo#__releases`. The route treats the leading `1.` as a version and switches to older releases, where there is no matching version to open. An invalid version string should leave the requested release page selected.
- evidence: read
- severity: low
- fix: apps/site/routes.test.ts
- size: line
- cause: version recognition checks only the major prefix
- confidence: sure

## Demos routes accept and ignore extra path segments
- where: apps/shared/packageRoutes.ts:34 (parsePackageRoute)
- scenario: Open `#pkg/geom/demos/typo`. The parser accepts it as a package page and supplies an unused rest value, so the package view shows the same demos tab as `#pkg/geom/demos`. The route grammar gives the demos tab no child paths, so the invalid address should be rejected like an overview address with a suffix.
- evidence: read
- severity: low
- fix: apps/shared/packageRoutes.test.ts
- size: line
- cause: suffix validation covers only the overview tab
- confidence: sure

## Reloading one Forge story frame blocks recovery in other frames
- where: apps/shared/chunkReload.ts:66 (reloadOnStaleChunks)
- scenario: Keep two same-origin Forge comparison frames open across a deploy, then let each request an obsolete chunk within 30 seconds. The first frame records a reload under the shared base URL and reloads only itself. The second shares the shell tab's session storage and finds that same record, so it stays stale and surfaces the import failure even though its document has never reloaded.
- evidence: read
- severity: medium
- fix: apps/forge/forge.frame.tsx, apps/site/__tests__/chunkReload.test.ts
- size: design
- cause: reload budget is shared across documents while reload targets one document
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

<!-- done: 3 findings, files read: 12 -->
