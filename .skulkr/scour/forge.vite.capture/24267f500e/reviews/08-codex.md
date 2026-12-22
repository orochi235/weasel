## Ref target members lose explicit null and undefined
- where: packages/forge/src/vite/apiRef.ts:55 (memberEntry)
- scenario: A component exposes a handle with `selection: string | null` and `ready: boolean | undefined`. Its API table prints `string` and `boolean`, so consumers reading the generated signatures miss the checks required before using either property.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional non-nullable conversion of member types
- confidence: sure

## Ref target variants discard later signatures for the same member
- where: packages/forge/src/vite/apiRef.ts:22 (refOf)
- scenario: A ref prop accepts `Ref<TextHandle> | Ref<NumberHandle>`, where both expose `value` with different types. The dossier lists both handle types but shows just the first handle's `value` signature, omitting the other supported type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: name-only first-wins member merge
- confidence: sure

## Ref props shared by only some union arms lose their later targets
- where: packages/forge/src/vite/apiTable.ts:37 (apiTable)
- scenario: A discriminated props union has an arm without a ref and two arms with distinct supported handle refs. The dossier describes only the first handle because the ref branch reads the representative symbol while ordinary props use all declaring symbols for this case.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/apiRef.ts
- size: function
- cause: ref extraction ignores additional declaring symbols
- confidence: sure

## A nullable callback prop can be printed as a callback with a nullable result
- where: packages/forge/src/vite/apiTable.ts:147 (writtenType)
- scenario: A prop declared as `callback: (() => string) | null` through an instantiated generic uses the checker-printed fallback. The fallback prints the non-nullable function then appends ` | null`, producing `() => string | null`, which puts null on the return value instead of the prop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: union construction ignores function-type precedence
- confidence: sure

## A type-only local default export makes Forge index a non-story module
- where: packages/forge/src/vite/ast.ts:203 (isDefaultExport)
- scenario: A glob-matched TypeScript file declares `interface MetaShape {}`, uses `export default MetaShape`, and exports a named function. TypeScript erases the default export. Babel represents it as an identifier in an ExportDefaultDeclaration, so indexProgram treats the function as a CSF story even though the runtime module has no default meta.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts
- size: function
- cause: default export classification checks the syntax node without resolving the identifier
- confidence: sure

## Build page hoisting rewrites literal text in the configured title
- where: packages/forge/src/vite/build.ts:35 (up)
- scenario: Set the workshop title to `Example src="../../assets/icon.svg"` and build. The title text becomes `Example src="./assets/icon.svg"` because the URL rewrite matches attribute-like text inside the title element. The dev page preserves the configured title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attribute matching runs over raw document text
- confidence: sure

## Capture drops cookies when forwarding allowlisted asset requests
- where: packages/forge/src/vite/capture/browser.ts:118 (passThrough)
- scenario: An allowlisted asset server sets a cookie on a redirect and requires it for the image on the next request. Forge returns the Set-Cookie header to Chromium, but forwards only Playwright's request.headers(), which excludes cookie-related headers. The destination receives no cookie and the screenshot misses the image.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forwarding uses the filtered request header accessor
- confidence: sure

## Idle Chromium shutdown retains a nested history of prior closes
- where: packages/forge/src/vite/capture/browser.ts:195 (shut)
- scenario: Keep a Forge dev server running and capture intermittently, with more than two minutes between batches. Every idle shutdown retains the previous shutdown's Promise.all result as the first element of a new array, leaving all prior result arrays reachable for the lifetime of the capture browser wrapper.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shutdown chain resolves to its accumulated results
- confidence: sure

## A renamed compound component can lose its assigned members in the dependency graph
- where: packages/forge/src/vite/bindings.ts:120 (memberKey)
- scenario: A component module has `const Tabs = Root; Tabs.Panel = Body; export { Tabs }`, and a story imports Tabs and names Tabs.Panel as its component. Resolving Tabs first collapses it to Root, then looks up the member assignment under Root even though the assignment was indexed under Tabs. Unless there is a local Panel binding, the graph misses Body.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/moduleInfo.ts
- size: function
- cause: member assignments and owner lookup use different alias identities
- confidence: likely

## A long-lived dependency graph retains modules for removed stories
- where: packages/forge/src/vite/componentGraph.ts:93 (build)
- scenario: Add stories for successive sets of existing components, then remove those stories while keeping the component files. After each rebuild the old component files can be unreachable from all stories yet their parsed ModuleInfo objects remain cached. Deleting stories triggers reset, which retains every successfully parsed file.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parsed module cache has no reachability pruning
- confidence: sure

## A second endpoint close can finish before Chromium closes
- where: packages/forge/src/vite/capture/endpoint.ts:259 (serveCapture.close)
- scenario: With Chromium running, call close twice before the first call settles, for example when two teardown paths converge. The first call clears launched before awaiting the browser's close. The second finds no launch to await and resolves while the browser can still be running.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shutdown promise is not shared between close callers
- confidence: sure

## Files read

packages/forge/src/vite/apiReading.ts
packages/forge/src/vite/apiRef.ts
packages/forge/src/vite/apiTable.ts
packages/forge/src/vite/ast.ts
packages/forge/src/vite/autoTitle.ts
packages/forge/src/vite/bindings.ts
packages/forge/src/vite/build.ts
packages/forge/src/vite/capture/browser.ts
packages/forge/src/vite/capture/cache.ts
packages/forge/src/vite/capture/endpoint.ts
packages/forge/src/vite/capture/entries.ts
packages/forge/src/vite/capture/payload.ts
packages/forge/src/vite/componentGraph.ts

<!-- done: 11 findings, files read: 13 -->
